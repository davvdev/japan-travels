'use client';

export function ConfirmDeleteForm({
  action,
  field,
  id,
  label,
  message,
}: {
  action: (formData: FormData) => Promise<void>;
  field: 'postId' | 'pollId';
  id: string;
  label: string;
  message: string;
}) {
  return (
    <form
      action={action}
      onSubmit={(event) => {
        if (!window.confirm(message)) event.preventDefault();
      }}
    >
      <input type="hidden" name={field} value={id} />
      <input type="hidden" name="confirmDelete" value="yes" />
      <button className="danger-button" type="submit">
        {label}
      </button>
    </form>
  );
}
