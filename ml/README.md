# AccreditIQ Machine Learning Platform (`ml/`)

This directory houses the offline training pipelines and evaluation metadata for classical ML models deployed within the AccreditIQ NBA Accreditation platform.

## Model Inventory

| Model ID | Task Name | Architecture | Input Features | Output Target | Target Metric |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **ML-1** | Evidence Document Classifier | TF-IDF (1k tokens) + Multinomial Logistic Regression | Raw extracted document text | NBA Criteria `C1`–`C10` | Macro F1 $\ge 0.85$ |
| **ML-4** | Bloom's Taxonomy Question Classifier | Character & Word N-Gram TF-IDF + Logistic Regression | Exam Question Text | Bloom Level `L1`–`L6` | Macro F1 $\ge 0.88$ |
| **ML-6** | Course Attainment Early Warning | Gradient Boosted Decision Trees (50 trees, depth 3) | Mid-term scores, Attendance, CIE submissions | At-Risk indicator ($<60\%$ CO Attainment) | ROC-AUC $\ge 0.85$ |
| **ML-7** | Audit Score Range Conformal Bounds | Regularized Ridge Regression + MAPIE Split Conformal | Completion %, Evidence coverage, SFR, FQI | Calibrated $[\text{Score}_{\text{min}}, \text{Score}_{\text{max}}]$ | $90\%$ Marginal Coverage |

## Zero-Fake-Model Policy Compliance
As mandated by the AccreditIQ Universal Architecture:
- If a tenant has fewer than 50 verified historical samples ($N < 50$), all inferences strictly fall back to unit-tested rule engines with the indicator:
  `"status": "rules_based_active", "disclaimer": "Rules-based baseline active (Insufficient institutional data for calibrated ML)"`.
- The platform never fabricates false confidence intervals or hallucinated ML certainty.

## Execution
```bash
pip install -r requirements.txt
python train_evidence_classifier.py
python train_bloom_classifier.py
python train_attainment_predictor.py
python train_audit_bounds.py
```
