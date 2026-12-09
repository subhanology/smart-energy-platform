type Values = Record<string, string>;

const hasLetter = (value: string) => /\\p{L}/u.test(value);
const namePattern = /^[\\p{L}\\p{M}0-9 .,'()&/-]+$/u;
const addressPattern = /^[\\p{L}\\p{M}0-9 .,'#()&/-]+$/u;
const placePattern = /^[\\p{L}\\p{M} .'-]+$/u;
const codePattern = /^[\\p{L}\\p{M}0-9_-]+$/u;

function optionalText(errors: Record<string, string>, values: Values, field: string, label: string, min: number, max: number, pattern: RegExp, patternMessage: string, requireLetter = false) {
  const value = (values[field] ?? '').trim();
  if (!value) return;
  if (value.length < min || value.length > max) errors[field] = label + ' must be ' + min + '-' + max + ' characters.';
  else if (!pattern.test(value)) errors[field] = patternMessage;
  else if (requireLetter && !hasLetter(value)) errors[field] = label + ' must contain at least one letter.';
}

export function validateOrganizationForm(values: Values) {
  const errors: Record<string, string> = {};
  optionalText(errors, values, 'name', 'Organization name', 2, 160, namePattern, 'Use letters, numbers, spaces and ordinary punctuation.', true);
  if (!(values.name ?? '').trim()) errors.name = 'Organization name is required.';
  optionalText(errors, values, 'address', 'Address', 2, 200, addressPattern, 'Enter a valid address using letters, numbers and ordinary address punctuation.', true);
  optionalText(errors, values, 'city', 'City', 2, 100, placePattern, 'City may contain letters, spaces, apostrophes or hyphens only.', true);
  optionalText(errors, values, 'country', 'Country', 2, 120, placePattern, 'Country may contain letters, spaces, apostrophes or hyphens only.', true);
  const email = (values.contactEmail ?? '').trim();
  if (email && !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email)) errors.contactEmail = 'Enter a valid e-mail address.';
  const phone = (values.phone ?? '').trim();
  if (phone && (phone.length < 7 || phone.length > 40 || !/^\\+?[0-9\\s().-]+$/.test(phone) || !/[0-9]/.test(phone))) errors.phone = 'Enter a valid phone number.';
  return errors;
}

export function validateBuildingForm(values: Values) {
  const errors: Record<string, string> = {};
  optionalText(errors, values, 'name', 'Name', 2, 140, namePattern, 'Use letters, numbers, spaces and ordinary punctuation.', true);
  if (!(values.name ?? '').trim()) errors.name = 'Name is required.';
  const code = (values.code ?? '').trim();
  if (!code) errors.code = 'Code is required.';
  else if (code.length > 40 || !codePattern.test(code)) errors.code = 'Code may contain letters, numbers, hyphens or underscores only (1-40 characters).';
  optionalText(errors, values, 'buildingType', 'Type', 2, 80, namePattern, 'Use letters, numbers, spaces and ordinary punctuation.', true);
  optionalText(errors, values, 'address', 'Address', 2, 200, addressPattern, 'Enter a valid address using letters, numbers and ordinary address punctuation.', true);
  optionalText(errors, values, 'city', 'City', 2, 100, placePattern, 'City may contain letters, spaces, apostrophes or hyphens only.', true);
  optionalText(errors, values, 'country', 'Country', 2, 120, placePattern, 'Country may contain letters, spaces, apostrophes or hyphens only.', true);
  const floors = (values.floors ?? '').trim();
  if (floors && (!/^\\d+$/.test(floors) || Number(floors) > 300)) errors.floors = 'Floors must be a whole number between 0 and 300.';
  return errors;
}

export function validateDepartmentForm(values: Values) {
  const errors: Record<string, string> = {};
  optionalText(errors, values, 'name', 'Name', 2, 140, namePattern, 'Use letters, numbers, spaces and ordinary punctuation.', true);
  if (!(values.name ?? '').trim()) errors.name = 'Name is required.';
  const code = (values.code ?? '').trim();
  if (!code) errors.code = 'Code is required.';
  else if (code.length > 40 || !codePattern.test(code)) errors.code = 'Code may contain letters, numbers, hyphens or underscores only (1-40 characters).';
  const description = (values.description ?? '').trim();
  if (description && (description.length < 2 || description.length > 500)) errors.description = 'Description must be 2-500 characters.';
  return errors;
}
