import os
import random
import numpy as np
import tensorflow as tf
from tensorflow.keras import layers, models, Model
from PIL import Image, ImageDraw, ImageFilter

# Set random seeds for reproducibility
np.random.seed(42)
random.seed(42)
tf.random.set_seed(42)

IMG_SIZE = (128, 128)
DATASET_DIR = os.path.join(os.path.dirname(__file__), "dataset")
MODELS_DIR = os.path.join(os.path.dirname(__file__), "models")

# Custom Layer for absolute difference (used in Siamese network)
@tf.keras.utils.register_keras_serializable()
class L1Distance(layers.Layer):
    def __init__(self, **kwargs):
        super(L1Distance, self).__init__(**kwargs)

    def call(self, inputs):
        return tf.abs(inputs[0] - inputs[1])

# 1. Synthetic Signature Generator
def bezier_curve(p0, p1, p2, p3, num_points=100):
    t = np.linspace(0, 1, num_points)
    # Cubic bezier formula
    curve = (
        (1 - t)[:, None] ** 3 * p0
        + 3 * (1 - t)[:, None] ** 2 * t[:, None] * p1
        + 3 * (1 - t)[:, None] * t[:, None] ** 2 * p2
        + t[:, None] ** 3 * p3
    )
    return curve

def generate_user_template(user_id):
    """Generate a fixed signature template for a user based on their ID."""
    state = np.random.RandomState(user_id)
    num_strokes = state.randint(2, 5)
    strokes = []
    
    for _ in range(num_strokes):
        # Generate 4 control points in 128x128 space (with margins)
        p0 = state.uniform(15, 110, size=2)
        p1 = state.uniform(15, 110, size=2)
        p2 = state.uniform(15, 110, size=2)
        p3 = state.uniform(15, 110, size=2)
        strokes.append((p0, p1, p2, p3))
        
    return strokes

def render_signature(strokes, genuine=True, shake_level=0.0, line_width=3, blur=0.0):
    """Render strokes into a PIL Image."""
    img = Image.new("L", IMG_SIZE, color=255) # White background
    draw = ImageDraw.Draw(img)
    
    for stroke in strokes:
        p0, p1, p2, p3 = stroke
        # Add slight variations per render
        if genuine:
            # Minor perturbation for genuine variation
            p0 = p0 + np.random.normal(0, 1.5, size=2)
            p1 = p1 + np.random.normal(0, 1.5, size=2)
            p2 = p2 + np.random.normal(0, 1.5, size=2)
            p3 = p3 + np.random.normal(0, 1.5, size=2)
            points = bezier_curve(p0, p1, p2, p3, num_points=60)
        else:
            # Major perturbation or tremors for forgery
            p0 = p0 + np.random.normal(0, 5.0, size=2)
            p1 = p1 + np.random.normal(0, 5.0, size=2)
            p2 = p2 + np.random.normal(0, 5.0, size=2)
            p3 = p3 + np.random.normal(0, 5.0, size=2)
            points = bezier_curve(p0, p1, p2, p3, num_points=60)
            
            # Add high-frequency shakiness (tremor)
            if shake_level > 0:
                noise = np.random.normal(0, shake_level, size=points.shape)
                points += noise
                
        # Draw lines connecting points
        for i in range(len(points) - 1):
            x1, y1 = points[i]
            x2, y2 = points[i+1]
            
            # Draw variable width strokes if genuine, or uniform if forged
            w = line_width
            if genuine:
                # Simulate pressure variation
                w = max(1, int(line_width + np.sin(i / 5.0) * 1.2))
                
            draw.line([int(x1), int(y1), int(x2), int(y2)], fill=0, width=w)
            
    # Post-processing (blur, noise removal)
    if blur > 0:
        img = img.filter(ImageFilter.GaussianBlur(blur))
        
    return img

def create_synthetic_dataset(num_users=12, samples_per_user=15):
    """Create directory structure and generate synthetic images."""
    os.makedirs(os.path.join(DATASET_DIR, "genuine"), exist_ok=True)
    os.makedirs(os.path.join(DATASET_DIR, "forged"), exist_ok=True)
    
    print(f"Generating synthetic dataset for {num_users} users ({samples_per_user} samples each)...")
    
    for user_id in range(1, num_users + 1):
        template = generate_user_template(user_id)
        
        # Generate Genuine Signatures
        for s in range(1, samples_per_user + 1):
            # Genuine: Smooth pressure, minor variations
            w = random.randint(2, 4)
            img = render_signature(template, genuine=True, line_width=w)
            img.save(os.path.join(DATASET_DIR, "genuine", f"user_{user_id}_{s}.png"))
            
        # Generate Forged Signatures
        for s in range(1, samples_per_user + 1):
            # Forged: Shaky tremor or distorted path
            shake = random.uniform(1.0, 2.5) if random.random() > 0.5 else 0.0
            w = random.choice([2, 4]) # uniform thickness
            img = render_signature(template, genuine=False, shake_level=shake, line_width=w)
            img.save(os.path.join(DATASET_DIR, "forged", f"user_{user_id}_{s}.png"))
            
    print("Dataset generation complete.")

# 2. Siamese Network Architecture
def create_base_network(input_shape):
    """Base network for feature extraction (shared weights)."""
    input_img = layers.Input(shape=input_shape)
    
    # Block 1
    x = layers.Conv2D(32, (3, 3), padding="same", activation="relu")(input_img)
    x = layers.MaxPooling2D((2, 2))(x)
    x = layers.Dropout(0.1)(x)
    
    # Block 2
    x = layers.Conv2D(64, (3, 3), padding="same", activation="relu")(x)
    x = layers.MaxPooling2D((2, 2))(x)
    x = layers.Dropout(0.1)(x)
    
    # Block 3 (captures spacing & loop patterns)
    x = layers.Conv2D(128, (3, 3), padding="same", activation="relu")(x)
    x = layers.MaxPooling2D((2, 2))(x)
    x = layers.Dropout(0.2)(x)
    
    # Dense Feature Embedding
    x = layers.Flatten()(x)
    x = layers.Dense(128, activation="relu")(x)
    x = layers.Dropout(0.3)(x)
    x = layers.Dense(64, activation="relu")(x)
    
    return Model(input_img, x, name="base_feature_extractor")

def create_siamese_network(input_shape):
    """Siamese network combining two inputs using absolute difference."""
    base_network = create_base_network(input_shape)
    
    input_ref = layers.Input(shape=input_shape, name="reference_input")
    input_qry = layers.Input(shape=input_shape, name="query_input")
    
    feat_ref = base_network(input_ref)
    feat_qry = base_network(input_qry)
    
    # L1 distance layer: compute absolute difference between features
    l1_distance = L1Distance(name="l1_distance")([feat_ref, feat_qry])
    
    # Classification head outputting a similarity score [0, 1]
    output = layers.Dense(1, activation="sigmoid", name="similarity_score")(l1_distance)
    
    return Model(inputs=[input_ref, input_qry], outputs=output, name="siamese_signature_network")

# 3. Data Preprocessing & Pair Creation
def preprocess_image(path):
    """Load image, convert to grayscale, normalize to [0,1], and invert."""
    img = Image.open(path).convert("L")
    img = img.resize(IMG_SIZE)
    arr = np.array(img, dtype=np.float32) / 255.0
    # Invert image: background becomes 0, signature lines become 1 (important for sparse CNN activations)
    arr = 1.0 - arr
    # Add channel dimension (128, 128, 1)
    return np.expand_dims(arr, axis=-1)

def build_pairs(num_users=12, samples_per_user=15):
    """Create positive and negative pairs for Siamese training."""
    pairs = []
    labels = []
    
    # Cache processed images to speed up pair generation
    gen_cache = {}
    forg_cache = {}
    
    for u in range(1, num_users + 1):
        gen_cache[u] = [
            preprocess_image(os.path.join(DATASET_DIR, "genuine", f"user_{u}_{s}.png"))
            for s in range(1, samples_per_user + 1)
        ]
        forg_cache[u] = [
            preprocess_image(os.path.join(DATASET_DIR, "forged", f"user_{u}_{s}.png"))
            for s in range(1, samples_per_user + 1)
        ]
        
    for u in range(1, num_users + 1):
        # Positive Pairs: (Genuine A, Genuine B) of same user -> Label 1
        for i in range(samples_per_user):
            for j in range(i + 1, samples_per_user):
                pairs.append([gen_cache[u][i], gen_cache[u][j]])
                labels.append(1.0)
                
        # Negative Pairs Type A: (Genuine A, Forged B) of same user -> Label 0
        for i in range(samples_per_user):
            for j in range(samples_per_user):
                pairs.append([gen_cache[u][i], forg_cache[u][j]])
                labels.append(0.0)
                
        # Negative Pairs Type B: (Genuine A of User X, Genuine B of User Y) -> Label 0
        for other_u in range(1, num_users + 1):
            if other_u == u:
                continue
            for i in range(5): # Limit pairs to prevent combinatorial explosion
                idx1 = random.randint(0, samples_per_user - 1)
                idx2 = random.randint(0, samples_per_user - 1)
                pairs.append([gen_cache[u][idx1], gen_cache[other_u][idx2]])
                labels.append(0.0)
                
    pairs = np.array(pairs)
    labels = np.array(labels, dtype=np.float32)
    
    # Shuffle dataset
    idx = np.arange(len(labels))
    np.random.shuffle(idx)
    
    return pairs[idx], labels[idx]

# 4. Main Training Routine
def main():
    if not os.path.exists(DATASET_DIR):
        create_synthetic_dataset()
        
    print("Loading images and constructing training pairs...")
    pairs, labels = build_pairs()
    print(f"Total pairs generated: {len(labels)}")
    print(f"Positive pairs: {np.sum(labels == 1.0)}, Negative pairs: {np.sum(labels == 0.0)}")
    
    # Split into train and validation
    split_idx = int(0.8 * len(labels))
    X_train_ref = pairs[:split_idx, 0]
    X_train_qry = pairs[:split_idx, 1]
    y_train = labels[:split_idx]
    
    X_val_ref = pairs[split_idx:, 0]
    X_val_qry = pairs[split_idx:, 1]
    y_val = labels[split_idx:]
    
    # Model compilation
    model = create_siamese_network(input_shape=(128, 128, 1))
    model.compile(
        optimizer=tf.keras.optimizers.Adam(learning_rate=0.001),
        loss="binary_crossentropy",  # standard loss for sigmoid match
        metrics=["accuracy"]
    )
    
    model.summary()
    
    print("Starting training...")
    # Since we are using CPU, keep epochs reasonable but enough for learning (8-10 epochs)
    history = model.fit(
        [X_train_ref, X_train_qry],
        y_train,
        validation_data=([X_val_ref, X_val_qry], y_val),
        epochs=2,
        batch_size=32
    )
    
    print("Training finished. Evaluating on validation set...")
    val_loss, val_acc = model.evaluate([X_val_ref, X_val_qry], y_val)
    print(f"Validation Loss: {val_loss:.4f}, Validation Accuracy: {val_acc:.4f}")
    
    os.makedirs(MODELS_DIR, exist_ok=True)
    model_save_path = os.path.join(MODELS_DIR, "signature_verification_model.keras")
    print(f"Saving model to {model_save_path}...")
    model.save(model_save_path)
    print("Model saved successfully.")

if __name__ == "__main__":
    main()
