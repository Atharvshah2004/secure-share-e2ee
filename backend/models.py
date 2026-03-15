from sqlalchemy import create_engine, Column, Integer, String, LargeBinary, DateTime, ForeignKey
from sqlalchemy.orm import DeclarativeBase
from sqlalchemy.orm import sessionmaker, relationship
from datetime import datetime

class Base(DeclarativeBase):
    pass

# ── User Table ────────────────────────────────────────────────────────
class User(Base):
    __tablename__ = 'users'

    id            = Column(Integer, primary_key=True, autoincrement=True)
    username      = Column(String(80), unique=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    public_key    = Column(String(2048), nullable=False)  # RSA public key PEM
    created_at    = Column(DateTime, default=datetime.utcnow)

    # Relationship — files sent and received
    files_sent     = relationship('File', foreign_keys='File.owner_id',     back_populates='owner')
    files_received = relationship('File', foreign_keys='File.recipient_id', back_populates='recipient')

    def __repr__(self):
        return f"<User {self.username}>"

# ── File Table ────────────────────────────────────────────────────────
class File(Base):
    __tablename__ = 'files'

    id                 = Column(Integer, primary_key=True, autoincrement=True)
    owner_id           = Column(Integer, ForeignKey('users.id'), nullable=False)
    recipient_id       = Column(Integer, ForeignKey('users.id'), nullable=False)
    ciphertext_path    = Column(String(255), nullable=False)   # path to encrypted file on disk
    encrypted_aes_key  = Column(String(512), nullable=False)   # RSA-wrapped AES key (hex)
    nonce              = Column(String(50),  nullable=False)   # AES nonce (hex)
    file_hash          = Column(String(64),  nullable=False)   # SHA-256 hash of original
    original_filename  = Column(String(255), nullable=False)   # original file name
    file_size          = Column(Integer,     nullable=False)   # size in bytes
    created_at         = Column(DateTime, default=datetime.utcnow)

    # Relationships
    owner     = relationship('User', foreign_keys=[owner_id],     back_populates='files_sent')
    recipient = relationship('User', foreign_keys=[recipient_id], back_populates='files_received')

    def __repr__(self):
        return f"<File {self.original_filename} → {self.recipient_id}>"


# ── Database Setup ────────────────────────────────────────────────────
engine  = create_engine('sqlite:///secure_share.db', echo=False)
Session = sessionmaker(bind=engine)

def init_db():
    """Create all tables"""
    Base.metadata.create_all(engine)
    print("✓ Database tables created!")

def get_session():
    """Get a database session"""
    return Session()


# ── Test ──────────────────────────────────────────────────────────────
if __name__ == "__main__":
    print("Setting up database...\n")

    # Create tables
    init_db()

    # Create a test session
    session = get_session()

    # Insert two test users
    alice = User(
        username      = "alice",
        password_hash = "hashed_password_here",
        public_key    = "alice_public_key_pem_here"
    )
    bob = User(
        username      = "bob",
        password_hash = "hashed_password_here",
        public_key    = "bob_public_key_pem_here"
    )

    session.add(alice)
    session.add(bob)
    session.commit()
    print("✓ Added users: alice and bob")

    # Query users
    users = session.query(User).all()
    print(f"\n✓ Users in database:")
    for user in users:
        print(f"   → ID: {user.id} | Username: {user.username} | Created: {user.created_at}")

    # Test relationship
    print(f"\n✓ Database structure working!")
    print(f"   Users table: {User.__tablename__}")
    print(f"   Files table: {File.__tablename__}")

    session.close()
    print("\n✅ Database setup complete!")