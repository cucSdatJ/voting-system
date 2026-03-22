import pytest
from app import app, db, Admin, Voter, Vote, bcrypt

# ── Cấu hình test ──────────────────────────────────────────
@pytest.fixture
def client():
    """Tạo test client với database riêng biệt, không ảnh hưởng data thật."""
    app.config['TESTING'] = True
    app.config['SQLALCHEMY_DATABASE_URI'] = 'sqlite:///:memory:'
    app.config['WTF_CSRF_ENABLED'] = False

    with app.app_context():
        db.create_all()

        # Tạo admin test
        hashed = bcrypt.generate_password_hash('testpass').decode('utf-8')
        admin = Admin(username='testadmin', password_hash=hashed)
        db.session.add(admin)
        db.session.commit()

    with app.test_client() as client:
        yield client

    with app.app_context():
        db.drop_all()


@pytest.fixture
def auth_client(client):
    """Test client đã đăng nhập sẵn với quyền admin."""
    client.post('/login', json={'username': 'testadmin', 'password': 'testpass'})
    return client


# ── Test: Voter Registration ───────────────────────────────
def test_register_voter_success(client):
    res = client.post('/voters', json={'voter_id': 'V001', 'name': 'Alice'})
    assert res.status_code == 201
    assert res.json['message'] == 'Voter registered successfully'


def test_register_voter_duplicate(client):
    client.post('/voters', json={'voter_id': 'V001', 'name': 'Alice'})
    res = client.post('/voters', json={'voter_id': 'V001', 'name': 'Alice'})
    assert res.status_code == 400
    assert 'already registered' in res.json['message']


def test_register_voter_missing_field(client):
    res = client.post('/voters', json={'voter_id': 'V001'})  # thiếu name
    assert res.status_code == 400


# ── Test: Authentication ───────────────────────────────────
def test_authenticate_success(client):
    client.post('/voters', json={'voter_id': 'V001', 'name': 'Alice'})
    res = client.post('/authenticate', json={'voter_id': 'V001'})
    assert res.status_code == 200


def test_authenticate_not_found(client):
    res = client.post('/authenticate', json={'voter_id': 'INVALID'})
    assert res.status_code == 404


def test_authenticate_already_voted(client):
    client.post('/voters', json={'voter_id': 'V001', 'name': 'Alice'})
    client.post('/vote', json={'voter_id': 'V001', 'candidate_id': 'CANDIDATE_A'})
    res = client.post('/authenticate', json={'voter_id': 'V001'})
    assert res.status_code == 403


# ── Test: Voting ───────────────────────────────────────────
def test_vote_success(client):
    client.post('/voters', json={'voter_id': 'V001', 'name': 'Alice'})
    res = client.post('/vote', json={'voter_id': 'V001', 'candidate_id': 'CANDIDATE_A'})
    assert res.status_code == 201
    assert res.json['message'] == 'Vote cast successfully'


def test_vote_double_voting_blocked(client):
    client.post('/voters', json={'voter_id': 'V001', 'name': 'Alice'})
    client.post('/vote', json={'voter_id': 'V001', 'candidate_id': 'CANDIDATE_A'})
    res = client.post('/vote', json={'voter_id': 'V001', 'candidate_id': 'CANDIDATE_A'})
    assert res.status_code == 403
    assert 'already voted' in res.json['message']


def test_vote_voter_not_found(client):
    res = client.post('/vote', json={'voter_id': 'INVALID', 'candidate_id': 'CANDIDATE_A'})
    assert res.status_code == 404


def test_vote_missing_candidate(client):
    client.post('/voters', json={'voter_id': 'V001', 'name': 'Alice'})
    res = client.post('/vote', json={'voter_id': 'V001'})
    assert res.status_code == 400


# ── Test: Results (admin only) ─────────────────────────────
def test_results_requires_login(client):
    res = client.get('/results')
    assert res.status_code == 401


def test_results_success(auth_client):
    auth_client.post('/voters', json={'voter_id': 'V001', 'name': 'Alice'})
    auth_client.post('/voters', json={'voter_id': 'V002', 'name': 'Bob'})
    auth_client.post('/vote', json={'voter_id': 'V001', 'candidate_id': 'CANDIDATE_A'})
    auth_client.post('/vote', json={'voter_id': 'V002', 'candidate_id': 'CANDIDATE_A'})
    res = auth_client.get('/results')
    assert res.status_code == 200
    assert res.json['CANDIDATE_A'] == 2


def test_results_vote_count_accurate(auth_client):
    # 2 votes cho A, 1 vote cho B
    for i, candidate in enumerate(['CANDIDATE_A', 'CANDIDATE_A', 'CANDIDATE_B']):
        auth_client.post('/voters', json={'voter_id': f'V00{i}', 'name': f'Voter {i}'})
        auth_client.post('/vote', json={'voter_id': f'V00{i}', 'candidate_id': candidate})

    res = auth_client.get('/results')
    assert res.json['CANDIDATE_A'] == 2
    assert res.json['CANDIDATE_B'] == 1


# ── Test: Admin Login ──────────────────────────────────────
def test_login_success(client):
    res = client.post('/login', json={'username': 'testadmin', 'password': 'testpass'})
    assert res.status_code == 200


def test_login_wrong_password(client):
    res = client.post('/login', json={'username': 'testadmin', 'password': 'wrongpass'})
    assert res.status_code == 401


def test_login_wrong_username(client):
    res = client.post('/login', json={'username': 'hacker', 'password': 'testpass'})
    assert res.status_code == 401