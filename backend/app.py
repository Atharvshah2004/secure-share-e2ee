from flask import Flask
from flask_cors import CORS
from models import init_db
from auth import auth_bp
from files import files_bp

app = Flask(__name__)
CORS(app, expose_headers=['X-File-Hash', 'X-Encrypted-AES-Key', 'X-Nonce', 'X-Original-Filename'])

# Register blueprints
app.register_blueprint(auth_bp)
app.register_blueprint(files_bp)

# Initialize database
init_db()

@app.route('/')
def home():
    return {"message": "Secure Share API is running!", "status": "OK"}

@app.route('/health')
def health():
    return {"status": "healthy", "project": "E2EE File Sharing System"}

if __name__ == '__main__':
    app.run(debug=True, port=5000)