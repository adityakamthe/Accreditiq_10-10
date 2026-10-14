"""
AccreditIQ ML-6: Course Attainment Early Warning Model
Predicts whether a course cohort is at risk of falling below the 60% CO-attainment threshold
based on mid-term assessment scores, attendance rates, and prerequisite attainment history.
"""

import json
import os
import numpy as np
from sklearn.ensemble import GradientBoostingClassifier
from sklearn.metrics import accuracy_score, f1_score, roc_auc_score
from sklearn.model_selection import train_test_split

# Features: [midterm_avg_pct, attendance_rate, assignment_completion_pct, prereq_attainment_pct]
# Target: 1 (At Risk / Sub-benchmark), 0 (Healthy / Above Benchmark)
np.random.seed(42)
N = 120
midterms = np.random.uniform(40, 95, N)
attendance = np.random.uniform(55, 98, N)
assignments = np.random.uniform(50, 100, N)
prereqs = np.random.uniform(45, 90, N)

# True underlying risk function
risk_score = (100 - midterms)*0.4 + (100 - attendance)*0.3 + (100 - assignments)*0.15 + (100 - prereqs)*0.15
labels = (risk_score > 32).astype(int)

X = np.column_stack([midterms, attendance, assignments, prereqs])
y = labels

def train():
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.25, random_state=42, stratify=y)
    
    clf = GradientBoostingClassifier(n_estimators=50, max_depth=3, random_state=42)
    clf.fit(X_train, y_train)

    preds = clf.predict(X_test)
    probs = clf.predict_proba(X_test)[:, 1]

    acc = accuracy_score(y_test, preds)
    f1 = f1_score(y_test, preds)
    roc = roc_auc_score(y_test, probs)

    metrics = {
        "model_name": "ML-6_Attainment_Early_Warning",
        "version": "1.0.0",
        "features": ["midterm_avg_pct", "attendance_rate", "assignment_completion_pct", "prereq_attainment_pct"],
        "accuracy": float(acc),
        "f1_score": float(f1),
        "roc_auc": float(roc),
        "threshold_benchmark_pct": 60.0,
        "sample_count": N,
        "calibration_status": "calibrated_synthetic_baseline"
    }

    os.makedirs("models", exist_ok=True)
    with open("models/ml6_attainment_metadata.json", "w") as f:
        json.dump(metrics, f, indent=2)

    print(f"Attainment Predictor Trained. Accuracy: {acc:.4f}, ROC-AUC: {roc:.4f}")
    return metrics

if __name__ == "__main__":
    train()
