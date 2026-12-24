import type { SelectHTMLAttributes } from "react";

type SelectProps = SelectHTMLAttributes<HTMLSelectElement>;

export const PrioritySelect = (props: SelectProps) => (
    <select name="priority" aria-label="Priority" {...props}>
        <option value="urgent">Urgent</option>
        <option value="required">Required</option>
        <option value="completed">Completed</option>
    </select>
);

export const StatusSelect = (props: SelectProps) => (
    <select name="status" aria-label="Status" {...props}>
        <option value="not-started">Not started</option>
        <option value="in-progress">In progress</option>
        <option value="completed">Completed</option>
    </select>
);
