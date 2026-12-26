"use client";

import { useEffect } from "react";

type Field = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

function message(field: Field) {
  const state = field.validity;
  const type = (field as HTMLInputElement).type;
  if (state.valueMissing) {
    if (type === "checkbox") return "יש לסמן את התיבה כדי להמשיך";
    return "יש למלא את השדה הזה";
  }
  if (state.typeMismatch && type === "email") {
    return "כתובת האימייל אינה תקינה. לדוגמה: name@example.com";
  }
  if (state.tooShort) {
    return `יש להזין לפחות ${(field as HTMLInputElement).minLength} תווים`;
  }
  return "הערך בשדה הזה אינו תקין";
}

/** The browser writes form messages in its own language, so they are replaced. */
export default function HebrewValidation() {
  useEffect(() => {
    function onInvalid(event: Event) {
      const field = event.target as Field;
      field.setCustomValidity("");
      if (!field.validity.valid) field.setCustomValidity(message(field));
    }
    function clear(event: Event) {
      (event.target as Field).setCustomValidity?.("");
    }
    document.addEventListener("invalid", onInvalid, true);
    document.addEventListener("input", clear, true);
    document.addEventListener("change", clear, true);
    return () => {
      document.removeEventListener("invalid", onInvalid, true);
      document.removeEventListener("input", clear, true);
      document.removeEventListener("change", clear, true);
    };
  }, []);

  return null;
}
