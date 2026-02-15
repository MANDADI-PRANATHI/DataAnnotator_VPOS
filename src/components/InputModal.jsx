import React, { useState, useEffect, useRef } from "react";

export function InputModal({ isOpen, title, label, initialValue, onConfirm, onCancel }) {
    const [value, setValue] = useState(initialValue || "");
    const inputRef = useRef(null);

    useEffect(() => {
        if (isOpen) {
            setValue(initialValue || "");
            // Focus input after a brief delay to allow render
            setTimeout(() => {
                if (inputRef.current) inputRef.current.focus();
            }, 50);
        }
    }, [isOpen, initialValue]);

    const handleKeyDown = (e) => {
        if (e.key === "Enter") {
            e.preventDefault();
            onConfirm(value.trim());
        } else if (e.key === "Escape") {
            e.preventDefault();
            onCancel();
        }
    };

    if (!isOpen) return null;

    return (
        <div
            className="modal-overlay"
            onClick={onCancel}
            style={{ zIndex: 1100 }} // Ensure it's above other modals
        >
            <div className="modal" onClick={(e) => e.stopPropagation()}>
                <h2>{title}</h2>
                <div style={{ marginBottom: "1rem" }}>
                    <label
                        style={{
                            display: "block",
                            marginBottom: "0.5rem",
                            fontSize: "0.9rem",
                            color: "var(--text-muted)",
                        }}
                    >
                        {label}
                    </label>
                    <input
                        ref={inputRef}
                        type="text"
                        value={value}
                        onChange={(e) => setValue(e.target.value)}
                        onKeyDown={handleKeyDown}
                        style={{
                            width: "100%",
                            padding: "0.5rem",
                            fontSize: "1rem",
                            borderRadius: "4px",
                            border: "1px solid var(--border)",
                            background: "var(--background)",
                            color: "var(--text)",
                        }}
                    />
                </div>
                <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.75rem" }}>
                    <button type="button" className="btn" onClick={onCancel}>
                        Cancel
                    </button>
                    <button
                        type="button"
                        className="btn btn-primary"
                        onClick={() => onConfirm(value.trim())}
                        disabled={!value.trim()}
                    >
                        Create
                    </button>
                </div>
            </div>
        </div>
    );
}
