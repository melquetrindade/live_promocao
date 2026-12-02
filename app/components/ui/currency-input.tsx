"use client";

import { useLayoutEffect, useRef, useState } from "react";

type CurrencyInputProps = {
  id: string;
  name: string;
  defaultValue?: string;
  maxIntegerDigits?: number;
  required?: boolean;
  disabled?: boolean;
  className?: string;
};

const currencyFormatter = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

function toDigits(value: string) {
  const normalizedValue = value.trim().replace(",", ".");
  if (!/^\d+(?:\.\d{0,2})?$/.test(normalizedValue)) {
    return "";
  }

  const [integer, fraction = ""] = normalizedValue.split(".");
  return `${integer}${fraction.padEnd(2, "0").slice(0, 2)}`.replace(
    /^0+(?=\d)/,
    "",
  );
}

function formatDigits(digits: string) {
  return digits ? currencyFormatter.format(Number(digits) / 100) : "";
}

function toDecimal(digits: string) {
  if (!digits) {
    return "";
  }

  const paddedDigits = digits.padStart(3, "0");
  return `${paddedDigits.slice(0, -2)}.${paddedDigits.slice(-2)}`;
}

export function CurrencyInput({
  id,
  name,
  defaultValue = "",
  maxIntegerDigits = 8,
  required = false,
  disabled = false,
  className,
}: CurrencyInputProps) {
  const [digits, setDigits] = useState(() => toDigits(defaultValue));
  const inputRef = useRef<HTMLInputElement>(null);
  const shouldMoveCaret = useRef(false);
  const formattedValue = formatDigits(digits);

  useLayoutEffect(() => {
    const input = inputRef.current;

    if (input && shouldMoveCaret.current) {
      if (document.activeElement === input) {
        input.setSelectionRange(formattedValue.length, formattedValue.length);
      }
      shouldMoveCaret.current = false;
    }
  }, [formattedValue]);

  return (
    <>
      <input
        type="hidden"
        name={name}
        value={toDecimal(digits)}
        disabled={disabled}
      />
      <input
        ref={inputRef}
        id={id}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        value={formattedValue}
        onChange={(event) => {
          const nextDigits = event.currentTarget.value
            .replace(/\D/g, "")
            .replace(/^0+(?=\d)/, "")
            .slice(0, maxIntegerDigits + 2);
          shouldMoveCaret.current = true;
          setDigits(nextDigits);
        }}
        required={required}
        disabled={disabled}
        className={className}
      />
    </>
  );
}
