# Library yang digunakan
from flask import Flask, request, jsonify, redirect, render_template
import requests

# Main Server URL
MAIN_SERVER_URL = "https://api-gsserver.kertajaya.com"

app = Flask(__name__)

@app.route('/')
def index():
    return redirect('/admin')

@app.route('/login')
def login_page():
    return render_template('admin_login.html')

@app.route('/admin')
def admin_page():
    return render_template('admin.html')

def get_forward_headers():
    headers = {}
    if 'X-Username' in request.headers:
        headers['X-Username'] = request.headers['X-Username']
    if 'X-Session-Token' in request.headers:
        headers['X-Session-Token'] = request.headers['X-Session-Token']
    return headers

@app.route('/auth/login', methods=['POST'])
def proxy_login():
    try:
        # Forward the request to the main server
        response = requests.post(
            f"{MAIN_SERVER_URL}/auth/login",
            json=request.get_json(),
            headers=get_forward_headers(),
            timeout=10
        )
        return jsonify(response.json()), response.status_code
    except Exception as e:
        return jsonify({"query_status": "error", "message": f"Cannot connect to main server: {str(e)}"}), 500

@app.route('/auth/session/validate', methods=['POST'])
def proxy_session_validate():
    try:
        response = requests.post(
            f"{MAIN_SERVER_URL}/auth/session/validate",
            json=request.get_json(),
            headers=get_forward_headers(),
            timeout=10
        )
        return jsonify(response.json()), response.status_code
    except Exception as e:
        return jsonify({"query_status": "error", "message": f"Cannot connect to main server: {str(e)}"}), 500

@app.route('/auth/me', methods=['POST'])
def proxy_auth_me():
    try:
        response = requests.post(
            f"{MAIN_SERVER_URL}/auth/me",
            json=request.get_json(),
            headers=get_forward_headers(),
            timeout=10
        )
        return jsonify(response.json()), response.status_code
    except Exception as e:
        return jsonify({"query_status": "error", "message": f"Cannot connect to main server: {str(e)}"}), 500

@app.route('/locations', methods=['GET', 'POST'])
def proxy_locations():
    try:
        if request.method == 'GET':
            response = requests.get(
                f"{MAIN_SERVER_URL}/locations",
                headers=get_forward_headers(),
                timeout=10
            )
        elif request.method == 'POST':
            response = requests.post(
                f"{MAIN_SERVER_URL}/locations",
                json=request.get_json(),
                headers=get_forward_headers(),
                timeout=10
            )
        return jsonify(response.json()), response.status_code
    except Exception as e:
        return jsonify({"query_status": "error", "message": f"Cannot connect to main server: {str(e)}"}), 500

@app.route('/locations/<location_id>', methods=['PUT'])
def proxy_location_detail(location_id):
    try:
        response = requests.put(
            f"{MAIN_SERVER_URL}/locations/{location_id}",
            json=request.get_json(),
            headers=get_forward_headers(),
            timeout=10
        )
        return jsonify(response.json()), response.status_code
    except Exception as e:
        return jsonify({"query_status": "error", "message": f"Cannot connect to main server: {str(e)}"}), 500

@app.route('/locations/<location_id>/stations', methods=['GET', 'POST'])
def proxy_stations(location_id):
    try:
        if request.method == 'GET':
            response = requests.get(
                f"{MAIN_SERVER_URL}/locations/{location_id}/stations",
                headers=get_forward_headers(),
                timeout=10
            )
        elif request.method == 'POST':
            response = requests.post(
                f"{MAIN_SERVER_URL}/locations/{location_id}/stations",
                json=request.get_json(),
                headers=get_forward_headers(),
                timeout=10
            )
        return jsonify(response.json()), response.status_code
    except Exception as e:
        return jsonify({"query_status": "error", "message": f"Cannot connect to main server: {str(e)}"}), 500

@app.route('/locations/<location_id>/stations/<station_id>', methods=['PUT'])
def proxy_station_detail(location_id, station_id):
    try:
        response = requests.put(
            f"{MAIN_SERVER_URL}/locations/{location_id}/stations/{station_id}",
            json=request.get_json(),
            headers=get_forward_headers(),
            timeout=10
        )
        return jsonify(response.json()), response.status_code
    except Exception as e:
        return jsonify({"query_status": "error", "message": f"Cannot connect to main server: {str(e)}"}), 500

@app.route('/locations/<location_id>/transactions', methods=['GET'])
def proxy_transactions(location_id):
    try:
        response = requests.get(
            f"{MAIN_SERVER_URL}/locations/{location_id}/transactions",
            headers=get_forward_headers(),
            timeout=10
        )
        return jsonify(response.json()), response.status_code
    except Exception as e:
        return jsonify({"query_status": "error", "message": f"Cannot connect to main server: {str(e)}"}), 500

@app.route('/admin/settings', methods=['GET', 'POST'])
def proxy_admin_settings():
    try:
        if request.method == 'GET':
            response = requests.get(
                f"{MAIN_SERVER_URL}/admin/settings",
                headers=get_forward_headers(),
                timeout=10
            )
        elif request.method == 'POST':
            response = requests.post(
                f"{MAIN_SERVER_URL}/admin/settings",
                json=request.get_json(),
                headers=get_forward_headers(),
                timeout=10
            )
        return jsonify(response.json()), response.status_code
    except Exception as e:
        return jsonify({"query_status": "error", "message": f"Cannot connect to main server: {str(e)}"}), 500

@app.route('/admin/settings/reload', methods=['POST'])
def proxy_admin_settings_reload():
    try:
        response = requests.post(
            f"{MAIN_SERVER_URL}/admin/settings/reload",
            headers=get_forward_headers(),
            timeout=10
        )
        return jsonify(response.json()), response.status_code
    except Exception as e:
        return jsonify({"query_status": "error", "message": f"Cannot connect to main server: {str(e)}"}), 500

if __name__ == '__main__':
    app.run(host="0.0.0.0",port=9002, debug=True)
