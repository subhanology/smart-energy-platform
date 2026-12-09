import assert from 'node:assert/strict';
import { test } from 'node:test';
import { validateBuildingForm, validateDepartmentForm, validateOrganizationForm, } from './../src/lib/module2-validation.js';
test('organization form accepts valid profile details and rejects invalid names and locations', () => {
    assert.deepEqual(validateOrganizationForm({
        name: 'Campus 24',
        address: 'Block 4, Main Road',
        city: 'Rawalpindi',
        country: 'Pakistan',
        contactEmail: 'info@example.com',
        phone: '+92 300 1234567',
    }), {});
    const invalid = validateOrganizationForm({ name: '###', city: '12345', country: '99', phone: 'abc' });
    assert.ok(invalid.name);
    assert.ok(invalid.city);
    assert.ok(invalid.country);
    assert.ok(invalid.phone);
});
test('building form accepts alphanumeric building names and validates code, location and floors', () => {
    assert.deepEqual(validateBuildingForm({
        name: 'Block 12', code: '12004', buildingType: 'Academic 2',
        address: 'Street 5, Sector F', city: 'Islamabad', country: 'Pakistan', floors: '0',
    }), {});
    const invalid = validateBuildingForm({
        name: '12345', code: '###', buildingType: '!!!',
        city: 'Rawalpindi 2', country: '123', floors: '2.5',
    });
    for (const field of ['name', 'code', 'buildingType', 'city', 'country', 'floors'])
        assert.ok(invalid[field]);
});
test('department form validates names, codes and optional descriptions', () => {
    assert.deepEqual(validateDepartmentForm({ name: 'Electrical 2', code: '1200' }), {});
    assert.deepEqual(validateDepartmentForm({ name: 'Finance', code: 'FIN-02' }), {});
    const invalid = validateDepartmentForm({ name: '***', code: '!!', description: 'x' });
    assert.ok(invalid.name);
    assert.ok(invalid.code);
    assert.ok(invalid.description);
});
