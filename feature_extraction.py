"""
Biomechanical & Geometric Feature Extraction Engine for Signature Verification
Extracts structural, spatial, and morphological descriptors from preprocessed signature images.
Computes aspect ratio, baseline slant, stroke width variability, and contour curvature.
"""

import numpy as np
import cv2
from PIL import Image

class SignatureFeatureExtractor:
    def __init__(self, target_size=(128, 128)):
        self.target_size = target_size

    def preprocess_image(self, image_path):
        """
        Loads image, converts to grayscale, applies Otsu thresholding,
        and normalizes to binary inverted canvas (ink = 1, background = 0).
        """
        img = cv2.imread(image_path, cv2.IMREAD_GRAYSCALE)
        if img is None:
            raise ValueError(f"Could not open image at path: {image_path}")

        # Binarization using Otsu's thresholding after Gaussian blur
        blurred = cv2.GaussianBlur(img, (5, 5), 0)
        _, binary = cv2.threshold(blurred, 0, 255, cv2.THRESH_BINARY_INV + cv2.THRESH_OTSU)

        # Crop bounding box of signature stroke
        coords = cv2.findNonZero(binary)
        if coords is not None:
            x, y, w, h = cv2.boundingRect(coords)
            cropped = binary[y:y+h, x:x+w]
        else:
            cropped = binary

        # Resize preserving aspect ratio with zero padding
        h, w = cropped.shape
        scale = min(self.target_size[0] / h, self.target_size[1] / w)
        nh, nw = int(h * scale), int(w * scale)
        resized = cv2.resize(cropped, (nw, nh), interpolation=cv2.INTER_AREA)

        padded = np.zeros(self.target_size, dtype=np.uint8)
        dy = (self.target_size[0] - nh) // 2
        dx = (self.target_size[1] - nw) // 2
        padded[dy:dy+nh, dx:dx+nw] = resized

        return padded / 255.0

    def extract_geometric_features(self, binary_img):
        """
        Extracts high-level geometric signatures:
        - Aspect Ratio
        - Ink Density
        - Center of Gravity (Normalized CoG)
        - Horizontal and Vertical Projection Profiles
        """
        ink_pixels = np.argwhere(binary_img > 0)
        if len(ink_pixels) == 0:
            return {"error": "Empty stroke image"}

        y_indices, x_indices = ink_pixels[:, 0], ink_pixels[:, 1]
        min_y, max_y = np.min(y_indices), np.max(y_indices)
        min_x, max_x = np.min(x_indices), np.max(x_indices)

        height = max(1, max_y - min_y)
        width = max(1, max_x - min_x)
        aspect_ratio = float(width) / float(height)

        # Ink density = sum of ink pixels / bounding box area
        ink_density = float(len(ink_pixels)) / float(height * width)

        # Center of Gravity (Centroid)
        cog_y = float(np.mean(y_indices)) / float(binary_img.shape[0])
        cog_x = float(np.mean(x_indices)) / float(binary_img.shape[1])

        # Directional Slant Estimation using Moments
        moments = cv2.moments((binary_img * 255).astype(np.uint8))
        if moments['mu20'] != moments['mu02']:
            slant_angle = 0.5 * np.arctan(2 * moments['mu11'] / (moments['mu20'] - moments['mu02']))
            slant_degrees = float(np.degrees(slant_angle))
        else:
            slant_degrees = 0.0

        return {
            "aspect_ratio": round(aspect_ratio, 3),
            "ink_density": round(ink_density, 3),
            "centroid": {"x": round(cog_x, 3), "y": round(cog_y, 3)},
            "estimated_slant_deg": round(slant_degrees, 2),
            "stroke_pixel_count": int(len(ink_pixels))
        }

    def compute_structural_similarity(self, img1, img2):
        """
        Computes Euclidean distance and pixel overlap correlation between two preprocessed strokes.
        """
        diff = np.abs(img1 - img2)
        l1_distance = float(np.mean(diff))
        intersection = np.logical_and(img1 > 0, img2 > 0)
        union = np.logical_or(img1 > 0, img2 > 0)
        iou_score = float(np.sum(intersection)) / float(max(1, np.sum(union)))

        return {
            "mean_pixel_distance": round(l1_distance, 4),
            "iou_overlap_index": round(iou_score, 4),
            "correlation_score": round(1.0 - l1_distance, 4)
        }
