"""
ElevateU : Smart Student Companion  -  FLASK API
Run with:  python app.py      then open  http://127.0.0.1:5000

This file only has routes. All the real logic is in backend.py.
"""

from flask import Flask, jsonify, request, render_template
from backend import StudentCompanion

app = Flask(__name__)
companion = StudentCompanion("data.json")     # same backend as main.py


def error(message, code=400):
    return jsonify({"error": message}), code


# ---------- home page (the frontend) ----------
@app.route("/")
def home():
    return render_template("index.html")


# ---------- TASKS ----------
@app.route("/tasks", methods=["GET"])
def get_tasks():
    return jsonify([vars(t) for t in companion.tasks.tasks])


@app.route("/tasks", methods=["POST"])
def add_task():
    data = request.get_json()
    if not data or not data.get("title"):
        return error("title is required")
    companion.tasks.add_task(data["title"], data.get("deadline", ""))
    companion.save()
    return jsonify({"message": "Task added"}), 201


@app.route("/tasks/<int:number>/done", methods=["PUT"])
def finish_task(number):
    if not companion.tasks.mark_done(number):
        return error("Task not found", 404)
    companion.save()
    return jsonify({"message": "Task marked done"})


@app.route("/tasks/<int:number>", methods=["DELETE"])
def delete_task(number):
    if not companion.tasks.delete_task(number):
        return error("Task not found", 404)
    companion.save()
    return jsonify({"message": "Task deleted"})


# ---------- ATTENDANCE ----------
@app.route("/subjects", methods=["GET"])
def get_subjects():
    result = []
    for i, s in enumerate(companion.attendance.subjects):
        result.append({
            "number": i + 1,
            "name": s.name,
            "held": s.held,
            "attended": s.attended,
            "percentage": round(s.percentage(), 1),
            "can_skip": s.can_skip(),
            "must_attend": s.must_attend(),
        })
    return jsonify(result)


@app.route("/subjects", methods=["POST"])
def add_subject():
    data = request.get_json()
    if not data or not data.get("name"):
        return error("name is required")
    if companion.attendance.find_subject(data["name"]) is not None:
        return error("Subject already exists")
    companion.attendance.add_subject(data["name"])
    companion.save()
    return jsonify({"message": "Subject added"}), 201


@app.route("/subjects/<int:number>", methods=["PUT"])
def edit_subject(number):
    subjects = companion.attendance.subjects
    if not 1 <= number <= len(subjects):
        return error("Subject not found", 404)
    data = request.get_json()
    try:
        held = int(data["held"])
        attended = int(data["attended"])
    except (TypeError, KeyError, ValueError):
        return error("held and attended must be whole numbers")
    if not subjects[number - 1].set_counts(held, attended):
        return error("attended cannot be more than held, and numbers cannot be negative")
    companion.save()
    return jsonify({"message": "Attendance corrected"})


@app.route("/subjects/<int:number>", methods=["DELETE"])
def delete_subject(number):
    if not companion.attendance.delete_subject(number):
        return error("Subject not found", 404)
    companion.save()
    return jsonify({"message": "Subject deleted"})


@app.route("/subjects/<int:number>/<status>", methods=["PUT"])
def mark_attendance(number, status):
    subjects = companion.attendance.subjects
    if not 1 <= number <= len(subjects):
        return error("Subject not found", 404)
    if status == "present":
        subjects[number - 1].mark_present()
    elif status == "absent":
        subjects[number - 1].mark_absent()
    else:
        return error("status must be present or absent")
    companion.save()
    return jsonify({"message": "Attendance updated"})


# ---------- SGPA ----------
@app.route("/courses", methods=["GET"])
def get_courses():
    return jsonify({
        "courses": [vars(c) for c in companion.gpa.courses],
        "sgpa": round(companion.gpa.sgpa(), 2),
    })


@app.route("/courses", methods=["POST"])
def add_course():
    data = request.get_json()
    try:
        name = data["name"]
        credits = float(data["credits"])
        grade_point = float(data["grade_point"])
    except (TypeError, KeyError, ValueError):
        return error("name, credits and grade_point are required (numbers for the last two)")
    if credits <= 0:
        return error("credits must be more than 0")
    if not 0 <= grade_point <= 10:
        return error("grade_point must be between 0 and 10")
    companion.gpa.add_course(name, credits, grade_point)
    companion.save()
    return jsonify({"message": "Course added"}), 201


# ---------- EXPENSES ----------
@app.route("/expenses", methods=["GET"])
def get_expenses():
    return jsonify({
        "expenses": [vars(e) for e in companion.expenses.expenses],
        "total": companion.expenses.total(),
        "by_category": companion.expenses.total_by_category(),
    })


@app.route("/expenses", methods=["POST"])
def add_expense():
    data = request.get_json()
    try:
        description = data["description"]
        amount = float(data["amount"])
    except (TypeError, KeyError, ValueError):
        return error("description and amount are required (amount must be a number)")
    if amount <= 0:
        return error("amount must be more than 0")
    companion.expenses.add_expense(description, amount, data.get("category", "other"))
    companion.save()
    return jsonify({"message": "Expense added"}), 201


if __name__ == "__main__":
    app.run(debug=True)