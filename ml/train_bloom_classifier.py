"""
AccreditIQ ML-4: Bloom's Revised Taxonomy Question Classifier
Classifies examination questions into cognitive levels L1–L6 using action verbs and structural sentence features.
"""

import json
import os
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import Pipeline
from sklearn.metrics import accuracy_score, f1_score
from sklearn.model_selection import train_test_split

BLOOM_DATA = [
    # L1: Remember
    ("State Ohm's law and write its mathematical formula.", "L1"),
    ("Define mutual inductance and state its unit.", "L1"),
    ("List the major components of a thermal power plant.", "L1"),
    ("Recall the truth table of an XOR gate.", "L1"),
    ("Name the three terminals of a bipolar junction transistor.", "L1"),

    # L2: Understand
    ("Explain the working principle of a three-phase induction motor.", "L2"),
    ("Describe the difference between synchronous and induction generators.", "L2"),
    ("Summarize the advantages of HVDC transmission over HVAC.", "L2"),
    ("Illustrate the V-I characteristics of a PN junction diode.", "L2"),
    ("Classify DC motors based on their field winding connections.", "L2"),

    # L3: Apply
    ("Calculate the efficiency of a 10 kVA transformer at half load with 0.8 power factor.", "L3"),
    ("Determine the voltage regulation of a short transmission line given load impedance.", "L3"),
    ("Solve for the node voltages in the given bridge circuit using nodal analysis.", "L3"),
    ("Compute the resonant frequency of an RLC series circuit.", "L3"),
    ("Apply Thevenin's theorem to find the current through the load resistor.", "L3"),

    # L4: Analyze
    ("Analyze the stability of the given closed loop control system using Routh-Hurwitz criterion.", "L4"),
    ("Compare the performance of P, PI, and PID controllers in steady state error reduction.", "L4"),
    ("Distinguish between armature voltage control and field flux control in DC shunt motors.", "L4"),
    ("Investigate the harmonics present in the output of a three-phase voltage source inverter.", "L4"),
    ("Deconstruct the fault current waveform into symmetrical components.", "L4"),

    # L5: Evaluate
    ("Evaluate the suitability of using SF6 circuit breakers in extra-high-voltage substations.", "L5"),
    ("Assess the economic dispatch problem of three thermal generating units with transmission losses.", "L5"),
    ("Judge whether an overcurrent relay coordination scheme prevents misoperation under bus faults.", "L5"),
    ("Critique the transient response of an underdamped second-order servomechanism.", "L5"),
    ("Validate the choice of synchronous condenser for reactive power compensation.", "L5"),

    # L6: Create
    ("Design a lead compensator for a satellite attitude control system meeting phase margin specifications.", "L6"),
    ("Formulate a complete microcontroller-based maximum power point tracking MPPT solar charger algorithm.", "L6"),
    ("Synthesize a state variable feedback controller with pole placement for an inverted pendulum.", "L6"),
    ("Construct an automated SCADA architecture for microgrid load shedding under islanded conditions.", "L6"),
    ("Develop a hybrid battery management system hardware layout for electric vehicle battery packs.", "L6"),
]

def train():
    texts, labels = zip(*BLOOM_DATA)
    X_train, X_test, y_train, y_test = train_test_split(texts, labels, test_size=0.25, random_state=42, stratify=labels)

    pipeline = Pipeline([
        ('tfidf', TfidfVectorizer(ngram_range=(1, 2), min_df=1)),
        ('clf', LogisticRegression(C=2.0, max_iter=200, random_state=42))
    ])

    pipeline.fit(X_train, y_train)
    preds = pipeline.predict(X_test)

    acc = accuracy_score(y_test, preds)
    f1 = f1_score(y_test, preds, average='macro')

    metrics = {
        "model_name": "ML-4_Bloom_Taxonomy_Classifier",
        "version": "1.0.0",
        "levels": ["L1", "L2", "L3", "L4", "L5", "L6"],
        "accuracy": float(acc),
        "macro_f1": float(f1),
        "sample_count": len(BLOOM_DATA),
        "calibration_status": "calibrated_synthetic_baseline"
    }

    os.makedirs("models", exist_ok=True)
    with open("models/ml4_bloom_metadata.json", "w") as f:
        json.dump(metrics, f, indent=2)

    print(f"Bloom Classifier Trained. Accuracy: {acc:.4f}, Macro F1: {f1:.4f}")
    return metrics

if __name__ == "__main__":
    train()
