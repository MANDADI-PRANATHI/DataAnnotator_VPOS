
import React, { useEffect, useRef, useState } from "react";
import { LABEL_OFFSET } from "../constants";

export function LabelInput({ x, y, initialValue, onConfirm, onCancel }) {
    const [value, setValue] = useState(initialValue || "");
    const inputRef = useRef(null);

    useEffect(() => {
        if (inputRef.current) {
            inputRef.current.focus();
        }
    }, []);

    const handleKeyDown = (e) => {
        if (e.key === "Enter") {
            e.preventDefault();
            onConfirm(value.trim());
        } else if (e.key === "Escape") {
            e.preventDefault();
            onCancel();
        }
    };

    return (
        <div
            style={{
                position: "absolute",
                left: x + LABEL_OFFSET,
                top: y - 15,
                backgroundColor: "white",
                border: "1px solid #ccc",
                padding: "0.75rem",
                borderRadius: "8px",
                boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
                zIndex: 100,
                display: "flex",
                flexDirection: "column",
                gap: "0.5rem",
                minWidth: "200px",
            }}
            onClick={(e) => e.stopPropagation()}
        >
            <textarea
                ref={inputRef}
                value={value}
                onChange={(e) => setValue(e.target.value)}
                onKeyDown={(e) => {
                    // Allow Shift+Enter for new line, plain Enter to confirm
                    if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        onConfirm(value.trim());
                    } else if (e.key === "Escape") {
                        e.preventDefault();
                        onCancel();
                    }
                }}
                placeholder="Enter label..."
                rows={3}
                style={{
                    border: "1px solid #ddd",
                    borderRadius: "4px",
                    padding: "0.5rem",
                    fontSize: "0.9rem",
                    fontFamily: "inherit",
                    resize: "vertical",
                }}
            />
            <div style={{ display: "flex", gap: "0.5rem", justifyContent: "flex-end" }}>
                <button
                    type="button"
                    onClick={onCancel}
                    style={{
                        background: "transparent",
                        color: "#666",
                        border: "1px solid #ddd",
                        borderRadius: "4px",
                        cursor: "pointer",
                        padding: "4px 8px",
                        fontSize: "0.8rem",
                    }}
                >
                    Cancel
                </button>
                <button
                    type="button"
                    onClick={() => onConfirm(value.trim())}
                    style={{
                        background: "#2196f3",
                        color: "white",
                        border: "none",
                        borderRadius: "4px",
                        cursor: "pointer",
                        padding: "4px 12px",
                        fontSize: "0.8rem",
                        fontWeight: "500",
                    }}
                >
                    Save
                </button>
            </div>
        </div>
    );
}
