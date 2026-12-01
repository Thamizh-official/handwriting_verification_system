import os
import io
import json
from app import app

def test_flow():
    # Force loading of the model to verify it works
    from app import get_model
    model = get_model()
    if model is None:
        print("FAIL: Model could not be loaded!")
        return False
    print("SUCCESS: Model loaded successfully.")
    
    client = app.test_client()
    
    # 1. Register a user
    ref_path = "dataset/genuine/user_1_1.png"
    if not os.path.exists(ref_path):
        print(f"FAIL: Reference image {ref_path} not found.")
        return False
        
    with open(ref_path, "rb") as f:
        img_bytes = f.read()
        
    data = {
        "name": "John Doe",
        "reference_image": (io.BytesIO(img_bytes), "user_1_1.png")
    }
    
    print("Registering user John Doe...")
    response = client.post("/api/users", data=data, content_type="multipart/form-data")
    if response.status_code != 200:
        print(f"FAIL: Register user status code {response.status_code}. Response: {response.data}")
        return False
        
    res_data = json.loads(response.data)
    user_id = res_data["user_id"]
    print(f"SUCCESS: User registered with ID {user_id}. Ref path: {res_data['reference_image']}")
    
    # 2. Verify Genuine Signature
    qry_gen_path = "dataset/genuine/user_1_2.png"
    with open(qry_gen_path, "rb") as f:
        qry_gen_bytes = f.read()
        
    data_gen = {
        "user_id": user_id,
        "query_image": (io.BytesIO(qry_gen_bytes), "user_1_2.png")
    }
    
    print("Verifying genuine signature...")
    response_gen = client.post("/api/verify", data=data_gen, content_type="multipart/form-data")
    if response_gen.status_code != 200:
        print(f"FAIL: Verify genuine status code {response_gen.status_code}. Response: {response_gen.data}")
        return False
        
    res_gen_data = json.loads(response_gen.data)
    print(f"SUCCESS: Genuine verification result:")
    print(f"  Status: {res_gen_data['status']}")
    print(f"  Confidence: {res_gen_data['confidence']}%")
    print(f"  Similarity: {res_gen_data['similarity_score']}%")
    print(f"  Analysis: {res_gen_data['analysis']}")
    
    # 3. Verify Forged Signature
    qry_forg_path = "dataset/forged/user_1_1.png"
    with open(qry_forg_path, "rb") as f:
        qry_forg_bytes = f.read()
        
    data_forg = {
        "user_id": user_id,
        "query_image": (io.BytesIO(qry_forg_bytes), "user_1_1.png")
    }
    
    print("Verifying forged signature...")
    response_forg = client.post("/api/verify", data=data_forg, content_type="multipart/form-data")
    if response_forg.status_code != 200:
        print(f"FAIL: Verify forged status code {response_forg.status_code}. Response: {response_forg.data}")
        return False
        
    res_forg_data = json.loads(response_forg.data)
    print(f"SUCCESS: Forged verification result:")
    print(f"  Status: {res_forg_data['status']}")
    print(f"  Confidence: {res_forg_data['confidence']}%")
    print(f"  Similarity: {res_forg_data['similarity_score']}%")
    print(f"  Analysis: {res_forg_data['analysis']}")
    
    # 4. Check Stats and History
    print("Checking stats and history...")
    stats_res = client.get("/api/stats")
    history_res = client.get("/api/history")
    
    print(f"Stats: {json.loads(stats_res.data)}")
    print(f"History entries: {len(json.loads(history_res.data))}")
    print("ALL API FLOW TESTS PASSED successfully!")
    return True

if __name__ == "__main__":
    test_flow()
