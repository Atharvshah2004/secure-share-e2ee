from urllib import response

from flask import Blueprint, request, jsonify, send_file
from models import File, User, get_session
from auth import SECRET_KEY
import jwt
import os
import io

files_bp = Blueprint('files', __name__)
UPLOAD_FOLDER = 'uploads'

# ── JWT Helper ────────────────────────────────────────────────────────
def get_current_user(request):
    """Extract user from JWT token"""
    token = request.headers.get('Authorization', '').replace('Bearer ', '')
    if not token:
        return None
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=["HS256"])
        return payload
    except jwt.ExpiredSignatureError:
        return None
    except jwt.InvalidTokenError:
        return None

# ── Upload File ───────────────────────────────────────────────────────
@files_bp.route('/files/upload', methods=['POST'])
def upload_file():
    # Verify JWT
    current_user = get_current_user(request)
    if not current_user:
        return jsonify({"error": "Unauthorized — please login first"}), 401

    # Get form data
    encrypted_file  = request.files.get('file')
    encrypted_key   = request.form.get('encrypted_aes_key')
    nonce           = request.form.get('nonce')
    file_hash       = request.form.get('file_hash')
    original_name   = request.form.get('original_filename')
    recipient_name  = request.form.get('recipient_username')

    # Validate all fields present
    if not all([encrypted_file, encrypted_key, nonce, file_hash, original_name, recipient_name]):
        return jsonify({"error": "Missing required fields"}), 400

    # Find recipient
    session = get_session()
    recipient = session.query(User).filter_by(username=recipient_name).first()
    if not recipient:
        session.close()
        return jsonify({"error": f"Recipient '{recipient_name}' not found"}), 404

    # Save encrypted file to disk
    file_data = encrypted_file.read()
    file_size = len(file_data)

    # Check file size limit (10MB)
    if file_size > 10 * 1024 * 1024:
        session.close()
        return jsonify({"error": "File too large — maximum 10MB"}), 400

    # Create unique filename
    import uuid
    unique_filename = f"{uuid.uuid4().hex}_{original_name}.enc"
    file_path = os.path.join(UPLOAD_FOLDER, unique_filename)

    with open(file_path, 'wb') as f:
        f.write(file_data)

    # Save metadata to database
    new_file = File(
        owner_id          = current_user['user_id'],
        recipient_id      = recipient.id,
        ciphertext_path   = file_path,
        encrypted_aes_key = encrypted_key,
        nonce             = nonce,
        file_hash         = file_hash,
        original_filename = original_name,
        file_size         = file_size
    )

    session.add(new_file)
    session.commit()
    file_id = new_file.id
    session.close()

    return jsonify({
        "message":   "File uploaded successfully!",
        "file_id":   file_id,
        "recipient": recipient_name,
        "size":      file_size
    }), 201


# ── Download File ─────────────────────────────────────────────────────
@files_bp.route('/files/<int:file_id>/download', methods=['GET'])
def download_file(file_id):
    # Verify JWT
    current_user = get_current_user(request)
    if not current_user:
        return jsonify({"error": "Unauthorized — please login first"}), 401

    session = get_session()
    file = session.query(File).filter_by(id=file_id).first()

    if not file:
        session.close()
        return jsonify({"error": "File not found"}), 404

    # Only recipient can download
    if file.recipient_id != current_user['user_id']:
        session.close()
        return jsonify({"error": "Access denied — you are not the recipient"}), 403

    # Read encrypted file from disk
    with open(file.ciphertext_path, 'rb') as f:
        ciphertext = f.read()

    metadata = {
        "file_id":          file.id,
        "original_filename": file.original_filename,
        "encrypted_aes_key": file.encrypted_aes_key,
        "nonce":             file.nonce,
        "file_hash":         file.file_hash,
        "file_size":         file.file_size,
        "sender_id":         file.owner_id,
    }

    session.close()

    # Return encrypted file as binary + metadata in headers
    response = send_file(
        io.BytesIO(ciphertext),
        mimetype='application/octet-stream',
        as_attachment=True,
        download_name=file.original_filename + '.enc'
    )

    # Add metadata to response headers
    response.headers['X-File-Hash']         = file.file_hash 
    response.headers['X-Encrypted-AES-Key'] = file.encrypted_aes_key
    response.headers['X-Nonce']             = file.nonce
    response.headers['X-Original-Filename'] = file.original_filename
    response.headers['Access-Control-Expose-Headers'] = 'X-File-Hash, X-Encrypted-AES-Key, X-Nonce, X-Original-Filename'
    return response


# ── Inbox ─────────────────────────────────────────────────────────────
@files_bp.route('/files/inbox', methods=['GET'])
def inbox():
    current_user = get_current_user(request)
    if not current_user:
        return jsonify({"error": "Unauthorized"}), 401

    session = get_session()
    files = session.query(File).filter_by(
        recipient_id=current_user['user_id']
    ).all()

    result = []
    for f in files:
        sender = session.query(User).filter_by(id=f.owner_id).first()
        result.append({
            "file_id":           f.id,
            "original_filename": f.original_filename,
            "file_size":         f.file_size,
            "sender":            sender.username if sender else "unknown",
            "uploaded_at":       str(f.created_at)
        })

    session.close()
    return jsonify({"inbox": result, "count": len(result)}), 200


# ── Sent Files ────────────────────────────────────────────────────────
@files_bp.route('/files/sent', methods=['GET'])
def sent_files():
    current_user = get_current_user(request)
    if not current_user:
        return jsonify({"error": "Unauthorized"}), 401

    session = get_session()
    files = session.query(File).filter_by(
        owner_id=current_user['user_id']
    ).all()

    result = []
    for f in files:
        recipient = session.query(User).filter_by(id=f.recipient_id).first()
        result.append({
            "file_id":           f.id,
            "original_filename": f.original_filename,
            "file_size":         f.file_size,
            "recipient":         recipient.username if recipient else "unknown",
            "uploaded_at":       str(f.created_at)
        })

    session.close()
    return jsonify({"sent": result, "count": len(result)}), 200


# ── Delete File ───────────────────────────────────────────────────────
@files_bp.route('/files/<int:file_id>', methods=['DELETE'])
def delete_file(file_id):
    current_user = get_current_user(request)
    if not current_user:
        return jsonify({"error": "Unauthorized"}), 401

    session = get_session()
    file = session.query(File).filter_by(id=file_id).first()

    if not file:
        session.close()
        return jsonify({"error": "File not found"}), 404

    # Only owner can delete
    if file.owner_id != current_user['user_id']:
        session.close()
        return jsonify({"error": "Access denied — you are not the owner"}), 403

    # Delete from disk
    if os.path.exists(file.ciphertext_path):
        os.remove(file.ciphertext_path)

    # Delete from database
    session.delete(file)
    session.commit()
    session.close()

    return jsonify({"message": "File deleted successfully!"}), 200