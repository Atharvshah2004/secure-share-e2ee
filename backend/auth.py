from flask import Blueprint, request, jsonify
from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
import jwt
import datetime
from models import User, get_session

auth_bp = Blueprint('auth', __name__)
ph = PasswordHasher()
SECRET_KEY = "your-secret-key-change-this-in-production"

# ── Register ──────────────────────────────────────────────────────────
@auth_bp.route('/auth/register', methods=['POST'])
def register():
    data = request.get_json()

    # Validate input
    if not data or not data.get('username') or not data.get('password') or not data.get('public_key'):
        return jsonify({"error": "username, password and public_key are required"}), 400

    session = get_session()

    # Check if username already exists
    existing = session.query(User).filter_by(username=data['username']).first()
    if existing:
        session.close()
        return jsonify({"error": "Username already taken"}), 409

    # Hash password with Argon2
    password_hash = ph.hash(data['password'])

    # Create new user
    new_user = User(
        username      = data['username'],
        password_hash = password_hash,
        public_key    = data['public_key']
    )

    session.add(new_user)
    session.commit()

    user_id = new_user.id
    session.close()

    return jsonify({
        "message": "User registered successfully!",
        "user_id": user_id,
        "username": data['username']
    }), 201


# ── Login ─────────────────────────────────────────────────────────────
@auth_bp.route('/auth/login', methods=['POST'])
def login():
    data = request.get_json()

    if not data or not data.get('username') or not data.get('password'):
        return jsonify({"error": "username and password are required"}), 400

    session = get_session()

    # Find user
    user = session.query(User).filter_by(username=data['username']).first()
    if not user:
        session.close()
        return jsonify({"error": "Invalid username or password"}), 401

    # Verify password
    try:
        ph.verify(user.password_hash, data['password'])
    except VerifyMismatchError:
        session.close()
        return jsonify({"error": "Invalid username or password"}), 401

    # Generate JWT token
    token = jwt.encode({
        "user_id":  user.id,
        "username": user.username,
        "exp":      datetime.datetime.utcnow() + datetime.timedelta(hours=1)
    }, SECRET_KEY, algorithm="HS256")

    session.close()

    return jsonify({
        "message": "Login successful!",
        "token":   token,
        "user_id": user.id,
        "username": user.username
    }), 200


# ── Get Public Key ────────────────────────────────────────────────────
@auth_bp.route('/users/<int:user_id>/pubkey', methods=['GET'])
def get_pubkey(user_id):
    session = get_session()
    user = session.query(User).filter_by(id=user_id).first()
    session.close()

    if not user:
        return jsonify({"error": "User not found"}), 404

    return jsonify({
        "user_id":    user.id,
        "username":   user.username,
        "public_key": user.public_key
    }), 200


# ── Get User by Username ──────────────────────────────────────────────
@auth_bp.route('/users/find/<username>', methods=['GET'])
def find_user(username):
    session = get_session()
    user = session.query(User).filter_by(username=username).first()
    session.close()

    if not user:
        return jsonify({"error": "User not found"}), 404

    return jsonify({
        "user_id":    user.id,
        "username":   user.username,
        "public_key": user.public_key
    }), 200
    
    
    
    
    