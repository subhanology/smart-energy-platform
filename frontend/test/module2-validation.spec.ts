import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  validateBuildingForm,
  validateDepartmentForm,
  validateOrganizationForm,
} from '../src/lib/module2-validation';

test('organization form accepts alphanumeric names and rejects numeric city/country', () => {
  const valid = validateOrganizationForm({
    name: 'Campus 24',
    organizationType: 'University',
    address: 'Block 4, Main Road',
    city: 'Rawalpindi',
    country: 'Pakistan',
    contactEmail: 'info@example.com',
    phone: '+92 300 1234567',
  });
  assert.deepEqual(valid, {});

  const invalid = validateOrganizationForm({
    name: '###',
    city: '12345',
    country: '99',
  });
  assert.ok(invalid.name);
  assert.ok(invalid.city);
  assert.ok(invalid.country);
});

test('building form accepts numeric codes but validates names, locations and floors', () => {
  const valid = validateBuildingForm({
    name: 'Block 12',
    code: '12004',
    buildingType: 'Academic 2',
    address: 'Street 5, Sector F',
    city: 'Islamabad',
    country: 'Pakistan',
    floors: '0',
  });
  assert.deepEqual(valid, {});

  const invalid = validateBuildingForm({
    name: '12345',
    code: '###',
    buildingType: '!!!',
    city: 'Rawalpindi 2',
    country: '123',
    floors: '2.5',
  });
  assert.ok(invalid.name);
  assert.ok(invalid.code);
  assert.ok(invalid.buildingType);
  assert.ok(invalid.city);
  assert.ok(invalid.country);
  assert.ok(invalid.floors);
});

test('department form accepts alphabetic, numeric and alphanumeric codes', () => {
  assert.deepEqual(validateDepartmentForm({ name: 'Electrical 2', code: '1200' }), {});
  assert.deepEqual(validateDepartmentForm({ name: 'Finance', code: 'FIN-02' }), {});
  const invalid = validateDepartmentForm({ name: '***', code: '!!', description: 'x' });
  assert.ok(invalid.name);
  assert.ok(invalid.code);
  assert.ok(invalid.description);
});
