from flask import Flask, request, jsonify
from flask_sqlalchemy import SQLAlchemy
from sqlalchemy import func
from flask_cors import CORS
from flask_login import LoginManager, UserMixin, login_user, logout_user, current_user, login_required
from flask_bcrypt import Bcrypt
from flask_socketio import SocketIO
import os
from insight_tracker import InsightTracker

# Basic Setup
app = Flask(__name__)
CORS(app, supports_credentials=True)
socketio = SocketIO(app, cors_allowed_origins="*")
app.config['SECRET_KEY'] = 'iloveyou'
# Database Configuration
basedir = os.path.abspath(os.path.dirname(__file__))
app.config['SQLALCHEMY_DATABASE_URI'] = os.environ.get('DATABASE_URL','postgresql://postgres:huynhquocdatkk@localhost:5432/election_db')
app.config['SQLALCHEMY_DATABASE_URI'] = os.environ.get('DATABASE_URL','postgresql://postgres:huynhquocdatkk@localhost:5432/election_db')
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
# Initialize the database
db = SQLAlchemy(app)

# InsightStream tracking
tracker = InsightTracker(
    api_url=os.environ.get("INSIGHTSTREAM_URL", "http://localhost:8000"),
    project_id="votechain"
)

# init bcrypt and loginmanager
bcrypt = Bcrypt(app)
login_manager = LoginManager(app)

@login_manager.unauthorized_handler
def unauthorized():
    return jsonify({'message': 'Authentication required'}), 401
# Database Models
class Admin(db.Model, UserMixin):
    id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String(80), unique=True, nullable=False)
    password_hash = db.Column(db.String(128), nullable=False)
class Voter(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    voter_id = db.Column(db.String(50), unique=True, nullable=False)
    name = db.Column(db.String(100), nullable=False)
    has_voted = db.Column(db.Boolean, default=False, nullable=False)

class Vote(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    candidate_id = db.Column(db.String(50), nullable=False)
    voter_id_ref = db.Column(db.Integer, db.ForeignKey('voter.id'), nullable=False)

# User loader function
@login_manager.user_loader
def load_user(user_id):
    return db.session.get(Admin,int(user_id))
# API endpoints
@app.route('/')
def index():
    return "The Election Server is running!"

@app.route('/login', methods=['POST'])
def login():
    data = request.get_json()
    admin = Admin.query.filter_by(username=data['username']).first()
    if admin and bcrypt.check_password_hash(admin.password_hash, data['password']):
        login_user(admin)
        return jsonify({'message': 'Login successful'}), 200
    return jsonify({'message': 'Invalid username or password'}), 401

@app.route('/logout', methods=['POST'])
@login_required
def logout():
    logout_user()
    return jsonify({'message': 'Logout successful'}), 200

@app.route('/status')
@login_required
def status():
    if current_user.is_authenticated:
        return jsonify({'logged_in': True, 'username': current_user.username})
    else:
        return jsonify({'logged_in': False})

@app.route('/voters', methods=['POST'])
def register_voter():
    data = request.get_json()
    if not data or not 'voter_id' in data or not 'name' in data:
        return jsonify({'message': 'Missing voter_id or name'}), 400

    if Voter.query.filter_by(voter_id=data['voter_id']).first():
        return jsonify({'message': 'Voter already registered'}), 400

    new_voter = Voter(voter_id=data['voter_id'], name=data['name'])
    db.session.add(new_voter)
    db.session.commit()
    tracker.track_sync(
        event_name="voter_registered",
        properties={"name": data['name']},
        user_id=data['voter_id'],
    )
    return jsonify({'message': 'Voter registered successfully'}), 201

@app.route('/authenticate', methods=['POST'])
def authenticate_voter():
    data = request.get_json()
    if not data or not 'voter_id' in data:
        return jsonify({'message': 'Missing voter_id'}), 400

    voter = Voter.query.filter_by(voter_id=data['voter_id']).first()
    if not voter:
        return jsonify({'message': 'Voter not found'}), 404
    if voter.has_voted:
        return jsonify({'message': 'Voter has already voted'}), 403
    tracker.track_sync(
        event_name="authenticate",
        properties={},
        user_id=data['voter_id'],
    )
    return jsonify({'message': 'Authentication successful, proceed to vote'}), 200

@app.route('/vote', methods=['POST'])
def cast_vote():
    data = request.get_json()

    if not data:
        return jsonify({'message': 'Validation failed: No data received'}), 400

    if 'voter_id' not in data:
        return jsonify({'message': 'Validation failed: voter_id is missing'}), 400

    if 'candidate_id' not in data:
        return jsonify({'message': 'Validation failed: candidate_id is missing'}), 400
    voter = Voter.query.filter_by(voter_id=data['voter_id']).first()

    if not voter:
        return jsonify({'message': 'Voter not found'}), 404
    if voter.has_voted:
        return jsonify({'message': 'Voter has already voted'}), 403

    try:
        new_vote = Vote(candidate_id=data['candidate_id'], voter_id_ref=voter.id)
        voter.has_voted = True
        db.session.add(new_vote)
        db.session.commit()
        vote_counts = db.session.query(Vote.candidate_id, func.count(Vote.id)).group_by(Vote.candidate_id).all()
        socketio.emit('result_update', {c: n for c, n in vote_counts})
    except Exception as e:
        db.session.rollback()
        return jsonify({'message': 'An error occurred while casting the vote', 'error': str(e)}), 500
    tracker.track_sync(
        event_name="vote_cast",
        properties={"candidate_id": data['candidate_id']},
        user_id=data['voter_id'],
    )
    return jsonify({'message': 'Vote cast successfully'}), 201

@app.route('/results', methods=['GET'])
@login_required
def get_results():
    vote_counts = db.session.query(Vote.candidate_id, func.count(Vote.id)).group_by(Vote.candidate_id).all()
    results = {candidate: count for candidate, count in vote_counts}
    return jsonify(results), 200

# NEW: Get all voters for a specific candidate
@app.route('/results/<candidate_id>/voters', methods=['GET'])
@login_required
def get_candidate_voters(candidate_id):
    votes = db.session.query(Vote, Voter).join(
        Voter, Vote.voter_id_ref == Voter.id
    ).filter(Vote.candidate_id == candidate_id).all()

    voters = [
        {'voter_id': voter.voter_id, 'name': voter.name}
        for _, voter in votes
    ]
    return jsonify({
        'candidate_id': candidate_id,
        'total': len(voters),
        'voters': voters
    }), 200
# Main Execution
if __name__ == '__main__':
    with app.app_context():
        db.create_all()
    socketio.run(app, debug=True, host='0.0.0.0')