import os
import hashlib
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

# ── AES-256-GCM ──────────────────────────────────────────────────────

def generate_aes_key():
    """Generate a random 256-bit AES key"""
    return AESGCM.generate_key(bit_length=256)

def encrypt_file(data: bytes, key: bytes):
    """
    Encrypt file data using AES-256-GCM
    Returns: (ciphertext, nonce)
    """
    nonce = os.urandom(12)        # 96-bit random nonce
    aesgcm = AESGCM(key)
    ciphertext = aesgcm.encrypt(nonce, data, None)
    return ciphertext, nonce

def decrypt_file(ciphertext: bytes, key: bytes, nonce: bytes):
    """
    Decrypt file data using AES-256-GCM
    Returns: original file bytes
    """
    aesgcm = AESGCM(key)
    return aesgcm.decrypt(nonce, ciphertext, None)

# ── SHA-256 Integrity ─────────────────────────────────────────────────

def compute_hash(data: bytes):
    """Compute SHA-256 hash of file data"""
    return hashlib.sha256(data).hexdigest()

def verify_hash(data: bytes, expected_hash: str):
    """Verify file integrity by comparing hashes"""
    return compute_hash(data) == expected_hash


# ── Quick Test ────────────────────────────────────────────────────────

if __name__ == "__main__":
    print("Testing AES-256-GCM encryption...\n")

    # 1. Generate key
    key = generate_aes_key()
    print(f"✓ AES key generated: {key.hex()[:32]}...")

    # 2. Original data
    original = b"This is my secret file content! Nobody else can read this."
    print(f"✓ Original data: {original.decode()}")

    # 3. Compute hash before encryption
    original_hash = compute_hash(original)
    print(f"✓ SHA-256 hash: {original_hash[:32]}...")

    # 4. Encrypt
    ciphertext, nonce = encrypt_file(original, key)
    print(f"\n✓ Encrypted! Ciphertext looks like: {ciphertext.hex()[:32]}...")
    print(f"✓ Nonce: {nonce.hex()}")

    # 5. Decrypt
    decrypted = decrypt_file(ciphertext, key, nonce)
    print(f"\n✓ Decrypted: {decrypted.decode()}")

    # 6. Verify hash
    if verify_hash(decrypted, original_hash):
        print("\n✅ Hash verified — file is intact!")
    else:
        print("\n❌ Hash mismatch — file was tampered!")

    # 7. Tamper test
    print("\nTamper test — modifying ciphertext...")
    tampered = bytearray(ciphertext)
    tampered[5] ^= 0xFF
    try:
        decrypt_file(bytes(tampered), key, nonce)
        print("❌ Should have failed!")
    except Exception:
        print("✅ Tamper detected — decryption failed as expected!")
        
        
        from cryptography.hazmat.primitives.asymmetric import rsa, padding
from cryptography.hazmat.primitives import hashes, serialization

# ── RSA-2048 Key Pair ─────────────────────────────────────────────────

def generate_rsa_keypair():
    """Generate a 2048-bit RSA key pair"""
    private_key = rsa.generate_private_key(
        public_exponent=65537,
        key_size=2048
    )
    public_key = private_key.public_key()
    return private_key, public_key

def save_private_key(private_key, filepath):
    """Save private key to a PEM file"""
    pem = private_key.private_bytes(
        encoding=serialization.Encoding.PEM,
        format=serialization.PrivateFormat.PKCS8,
        encryption_algorithm=serialization.NoEncryption()
    )
    with open(filepath, 'wb') as f:
        f.write(pem)
    print(f"✓ Private key saved to {filepath}")

def save_public_key(public_key, filepath):
    """Save public key to a PEM file"""
    pem = public_key.public_bytes(
        encoding=serialization.Encoding.PEM,
        format=serialization.PublicFormat.SubjectPublicKeyInfo
    )
    with open(filepath, 'wb') as f:
        f.write(pem)
    print(f"✓ Public key saved to {filepath}")

def load_private_key(filepath):
    """Load private key from PEM file"""
    with open(filepath, 'rb') as f:
        return serialization.load_pem_private_key(f.read(), password=None)

def load_public_key(filepath):
    """Load public key from PEM file"""
    with open(filepath, 'rb') as f:
        return serialization.load_pem_public_key(f.read())

# ── RSA Key Wrapping ──────────────────────────────────────────────────

def wrap_aes_key(aes_key: bytes, public_key):
    """
    Encrypt AES key using recipient's RSA public key
    Only the recipient's private key can decrypt this
    """
    return public_key.encrypt(
        aes_key,
        padding.OAEP(
            mgf=padding.MGF1(algorithm=hashes.SHA256()),
            algorithm=hashes.SHA256(),
            label=None
        )
    )

def unwrap_aes_key(encrypted_key: bytes, private_key):
    """
    Decrypt AES key using recipient's RSA private key
    """
    return private_key.decrypt(
        encrypted_key,
        padding.OAEP(
            mgf=padding.MGF1(algorithm=hashes.SHA256()),
            algorithm=hashes.SHA256(),
            label=None
        )
    )


# ── Full Chain Test ───────────────────────────────────────────────────

if __name__ == "__main__":
    print("=" * 55)
    print("   FULL ENCRYPTION CHAIN TEST")
    print("=" * 55)

    # ── SENDER SIDE ──
    print("\n📤 SENDER SIDE:")

    # 1. Generate RSA keypair for recipient
    print("\nGenerating RSA-2048 key pair for recipient...")
    private_key, public_key = generate_rsa_keypair()
    save_private_key(private_key, "recipient_private.pem")
    save_public_key(public_key, "recipient_public.pem")

    # 2. Original file
    original_file = b"TOP SECRET: Project files for E2EE system!"
    print(f"\n✓ Original file: {original_file.decode()}")

    # 3. Hash original
    original_hash = compute_hash(original_file)
    print(f"✓ SHA-256 hash:  {original_hash[:40]}...")

    # 4. Generate AES key and encrypt file
    aes_key = generate_aes_key()
    ciphertext, nonce = encrypt_file(original_file, aes_key)
    print(f"✓ File encrypted with AES-256-GCM")
    print(f"✓ Ciphertext: {ciphertext.hex()[:40]}...")

    # 5. Wrap AES key with recipient's public key
    wrapped_key = wrap_aes_key(aes_key, public_key)
    print(f"✓ AES key wrapped with RSA public key")
    print(f"✓ Wrapped key: {wrapped_key.hex()[:40]}...")

    print("\n📦 Sending to server: ciphertext + wrapped_key + hash + nonce")
    print("   Server sees only encrypted data — cannot read anything!")

    # ── RECIPIENT SIDE ──
    print("\n📥 RECIPIENT SIDE:")

    # 6. Load private key and unwrap AES key
    loaded_private = load_private_key("recipient_private.pem")
    recovered_aes_key = unwrap_aes_key(wrapped_key, loaded_private)
    print(f"\n✓ AES key unwrapped with RSA private key")
    print(f"✓ Recovered key matches: {aes_key == recovered_aes_key}")

    # 7. Decrypt file
    decrypted_file = decrypt_file(ciphertext, recovered_aes_key, nonce)
    print(f"✓ File decrypted: {decrypted_file.decode()}")

    # 8. Verify hash
    if verify_hash(decrypted_file, original_hash):
        print(f"✓ Hash verified — file is intact!")
    else:
        print(f"❌ Hash mismatch — file tampered!")

    print("\n" + "=" * 55)
    print("✅ FULL CHAIN COMPLETE — E2EE Working!")
    print("=" * 55)