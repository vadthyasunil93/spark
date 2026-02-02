import sqlite3
from flask import Flask, render_template, request, jsonify, g
import os
import io
from pypdf import PdfReader

app = Flask(__name__)
DATABASE = 'resume_tool.db'

def get_db():
    db = getattr(g, '_database', None)
    if db is None:
        db = g._database = sqlite3.connect(DATABASE)
        db.row_factory = sqlite3.Row
    return db

@app.teardown_appcontext
def close_connection(exception):
    db = getattr(g, '_database', None)
    if db is not None:
        db.close()

def init_db():
    with app.app_context():
        db = get_db()
        # Create tables
        db.execute('''
            CREATE TABLE IF NOT EXISTS roles (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title TEXT NOT NULL,
                keywords TEXT NOT NULL
            )
        ''')
        
        # Check if roles exist, if not seed them
        cur = db.execute('SELECT count(*) FROM roles')
        if cur.fetchone()[0] == 0:
            seed_data = [
                ("Frontend Developer", "html,css,javascript,react,git,responsive design,accessibility,rest api"),
                ("Backend Developer", "python,node.js,sql,database design,api development,docker,aws,testing"),
                ("Data Scientist", "python,sql,machine learning,pandas,numpy,statistics,data visualization,tableau"),
                ("DevOps Engineer", "aws,azure,docker,kubernetes,cicd,linux,terraform,bash scripting"),
                ("Product Manager", "agile,scrum,roadmap,user stories,market research,analytics,stakeholder management")
            ]
            db.executemany('INSERT INTO roles (title, keywords) VALUES (?, ?)', seed_data)
            db.commit()
            print("Database initialized with seed data.")

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/roles')
def get_roles():
    db = get_db()
    cur = db.execute('SELECT id, title FROM roles')
    roles = cur.fetchall()
    return jsonify([dict(row) for row in roles])

@app.route('/api/extract_pdf', methods=['POST'])
def extract_pdf():
    if 'resume_file' not in request.files:
        return jsonify({'error': 'No file part'}), 400
    
    file = request.files['resume_file']
    
    if file.filename == '':
        return jsonify({'error': 'No selected file'}), 400
        
    if file and file.filename.lower().endswith('.pdf'):
        try:
            pdf_reader = PdfReader(file)
            text = ""
            for page in pdf_reader.pages:
                text += page.extract_text() + "\n"
            return jsonify({'text': text})
        except Exception as e:
            return jsonify({'error': f'Error reading PDF: {str(e)}'}), 500
            
    return jsonify({'error': 'Invalid file type. Please upload a PDF.'}), 400

@app.route('/api/analyze', methods=['POST'])
def analyze_resume():
    data = request.json
    resume_text = data.get('resume_text', '').lower()
    role_id = data.get('role_id')

    if not resume_text or not role_id:
        return jsonify({'error': 'Missing resume text or role selection'}), 400

    db = get_db()
    cur = db.execute('SELECT keywords FROM roles WHERE id = ?', (role_id,))
    row = cur.fetchone()

    if not row:
        return jsonify({'error': 'Role not found'}), 404

    keywords_list = [k.strip().lower() for k in row['keywords'].split(',')]
    
    # Analysis Logic
    matched_keywords = []
    missing_keywords = []

    # Simple matching (can be improved with regex for boundary checks)
    for keyword in keywords_list:
        if keyword in resume_text:
            matched_keywords.append(keyword)
        else:
            missing_keywords.append(keyword)

    total = len(keywords_list)
    matched_count = len(matched_keywords)
    score = int((matched_count / total) * 100) if total > 0 else 0

    return jsonify({
        'score': score,
        'matched_keywords': matched_keywords,
        'missing_keywords': missing_keywords,
        'total_keywords': total
    })

if __name__ == '__main__':
    if not os.path.exists(DATABASE):
        init_db()
    else:
        # Re-run init to ensure new tables/seed if deleted (check inside init_db handles duplication)
        init_db()
        
    app.run(debug=True, port=5000)
