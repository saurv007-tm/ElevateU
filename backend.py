"""
ElevateU : Smart Student Companion  -  BACKEND

Only plain Python is used here (classes, lists, dictionaries, files).
This file has NO input() and NO print(): it only holds the logic.
main.py is the part that talks to the user and calls this file.
"""

import json
import math
import os


# ------------------------------------------------------------
# 1. TASK TRACKER
# ------------------------------------------------------------
class Task:
    def __init__(self, title, deadline, done=False):
        self.title = title
        self.deadline = deadline
        self.done = done


class TaskManager:
    def __init__(self):
        self.tasks = []                      # list of Task objects

    def add_task(self, title, deadline):
        self.tasks.append(Task(title, deadline))

    def mark_done(self, number):
        """number starts from 1 (as shown to the user). Returns True/False."""
        if 1 <= number <= len(self.tasks):
            self.tasks[number - 1].done = True
            return True
        return False

    def delete_task(self, number):
        if 1 <= number <= len(self.tasks):
            self.tasks.pop(number - 1)
            return True
        return False


# ------------------------------------------------------------
# 2. ATTENDANCE TRACKER
# ------------------------------------------------------------
class Subject:
    def __init__(self, name, held=0, attended=0):
        self.name = name
        self.held = held                     # total classes taken
        self.attended = attended             # classes you were present in

    def mark_present(self):
        self.held += 1
        self.attended += 1

    def mark_absent(self):
        self.held += 1

    def set_counts(self, held, attended):
        """Fix a mistake: set the real numbers. Returns True if they make sense."""
        if held < 0 or attended < 0 or attended > held:
            return False
        self.held = held
        self.attended = attended
        return True

    def percentage(self):
        if self.held == 0:
            return 0.0
        return self.attended / self.held * 100

    def can_skip(self, required=75):
        """How many more classes can be missed and still stay at 'required' %."""
        skip = (self.attended * 100) // required - self.held
        return max(skip, 0)

    def must_attend(self, required=75):
        """How many classes in a row must be attended to reach 'required' %."""
        if self.percentage() >= required:
            return 0
        return math.ceil((required * self.held - 100 * self.attended) / (100 - required))


class AttendanceTracker:
    def __init__(self):
        self.subjects = []                   # list of Subject objects

    def add_subject(self, name):
        self.subjects.append(Subject(name))

    def delete_subject(self, number):
        """number starts from 1 (as shown to the user). Returns True/False."""
        if 1 <= number <= len(self.subjects):
            self.subjects.pop(number - 1)
            return True
        return False

    def find_subject(self, name):
        """Returns the Subject with this name (ignores capital letters) or None."""
        for s in self.subjects:
            if s.name.lower() == name.lower():
                return s
        return None


# ------------------------------------------------------------
# 3. GPA / SGPA CALCULATOR
# ------------------------------------------------------------
class Course:
    def __init__(self, name, credits, grade_point):
        self.name = name
        self.credits = credits
        self.grade_point = grade_point       # e.g. 10, 9, 8 ...


class GPACalculator:
    def __init__(self):
        self.courses = []                    # list of Course objects

    def add_course(self, name, credits, grade_point):
        self.courses.append(Course(name, credits, grade_point))

    def sgpa(self):
        total_credits = 0
        total_points = 0
        for c in self.courses:
            total_credits += c.credits
            total_points += c.credits * c.grade_point
        if total_credits == 0:
            return 0.0
        return total_points / total_credits


# ------------------------------------------------------------
# 4. EXPENSE TRACKER
# ------------------------------------------------------------
class Expense:
    def __init__(self, description, amount, category):
        self.description = description
        self.amount = amount
        self.category = category


class ExpenseTracker:
    def __init__(self):
        self.expenses = []                   # list of Expense objects

    def add_expense(self, description, amount, category):
        self.expenses.append(Expense(description, amount, category))

    def total(self):
        total = 0
        for e in self.expenses:
            total += e.amount
        return total

    def total_by_category(self):
        """Returns a dictionary like {'food': 450, 'travel': 120}"""
        result = {}
        for e in self.expenses:
            key = e.category.lower()
            result[key] = result.get(key, 0) + e.amount
        return result


# ------------------------------------------------------------
# MAIN BACKEND CLASS : joins everything + saves to a file
# ------------------------------------------------------------
class StudentCompanion:
    def __init__(self, filename="data.json"):
        self.filename = filename
        self.tasks = TaskManager()
        self.attendance = AttendanceTracker()
        self.gpa = GPACalculator()
        self.expenses = ExpenseTracker()
        self.load()

    def save(self):
        # vars(obj) turns an object's attributes into a dictionary
        data = {
            "tasks": [],
            "subjects": [],
            "courses": [],
            "expenses": [],
        }
        for t in self.tasks.tasks:
            data["tasks"].append(vars(t))
        for s in self.attendance.subjects:
            data["subjects"].append(vars(s))
        for c in self.gpa.courses:
            data["courses"].append(vars(c))
        for e in self.expenses.expenses:
            data["expenses"].append(vars(e))

        with open(self.filename, "w") as f:
            json.dump(data, f, indent=2)

    def load(self):
        if not os.path.exists(self.filename):
            return                           # first run, nothing saved yet

        with open(self.filename) as f:
            data = json.load(f)

        # Task(**d) means: pass the dictionary items as arguments
        for d in data.get("tasks", []):
            self.tasks.tasks.append(Task(**d))
        for d in data.get("subjects", []):
            self.attendance.subjects.append(Subject(**d))
        for d in data.get("courses", []):
            self.gpa.courses.append(Course(**d))
        for d in data.get("expenses", []):
            self.expenses.expenses.append(Expense(**d))