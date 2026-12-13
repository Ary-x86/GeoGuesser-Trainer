/** "relative" unless the caller already positions the element (Tailwind can't tell which of two position classes wins). */
export const positioned = (className?: string) => (/(^|\s)(absolute|fixed|sticky)(\s|$)/.test(className ?? "") ? undefined : "relative");
