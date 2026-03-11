import { useState, useRef, useEffect } from 'react';

interface AnswerInputProps {
  disabled: boolean;
  onSubmit: (answer: string) => void;
}

export default function AnswerInput({ disabled, onSubmit }: AnswerInputProps) {
  const [value, setValue] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!disabled) {
      setValue('');
      inputRef.current?.focus();
    }
  }, [disabled]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (value.trim() && !disabled) {
      onSubmit(value.trim());
    }
  };

  return (
    <form className="answer-form" onSubmit={handleSubmit}>
      <input
        ref={inputRef}
        type="text"
        className="input answer-input"
        placeholder={
          disabled
            ? 'Wait for your turn...'
            : 'Artist, song, or album name...'
        }
        value={value}
        onChange={(e) => setValue(e.target.value)}
        disabled={disabled}
        maxLength={100}
        autoComplete="off"
      />
      <button
        type="submit"
        className="btn btn-primary"
        disabled={disabled || !value.trim()}
      >
        Submit
      </button>
    </form>
  );
}
