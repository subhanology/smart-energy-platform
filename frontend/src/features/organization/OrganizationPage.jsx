import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useState } from 'react';
import { organizationApi } from '../../api/organization.api';
import { Button } from './../../components/Button.jsx';
import { ErrorState, LoadingBlock } from './../../components/Feedback.jsx';
import { Field, FormError, FormGrid, SelectInput, TextInput } from './../../components/Form.jsx';
import { PageHeader } from './../../components/PageHeader.jsx';
import { useToast } from './../../components/Toast.jsx';
import { useAction, useAsync, useFormState } from './../../lib/hooks.js';
import { can } from './../../lib/permissions.js';
import { useAuth } from './../auth/AuthContext.jsx';
import { validateOrganizationForm } from './../../lib/module2-validation.js';
const TYPES = ['University', 'Hospital', 'Industrial Facility', 'Corporate Campus', 'Other'];
export function OrganizationPage() {
    const org = useAsync((s) => organizationApi.get(s), []);
    if (org.loading && !org.data)
        return _jsx(LoadingBlock, {});
    if (!org.data)
        return _jsx(ErrorState, { error: org.error, onRetry: org.reload });
    return _jsx(OrganizationForm, { organization: org.data, onSaved: org.reload });
}
function OrganizationForm({ organization, onSaved }) {
    const auth = useAuth();
    const toast = useToast();
    const editable = can(auth.user?.role, 'organization.edit');
    const form = useFormState({
        name: organization.name,
        organizationType: organization.organizationType ?? 'Other',
        address: organization.address ?? '',
        city: organization.city ?? '',
        country: organization.country ?? '',
        contactEmail: organization.contactEmail ?? '',
        phone: organization.phone ?? '',
    });
    const save = useAction(organizationApi.update);
    const [clientErrors, setClientErrors] = useState({});
    async function submit(e) {
        e.preventDefault();
        const errors = validateOrganizationForm(form.values);
        setClientErrors(errors);
        if (Object.keys(errors).length)
            return;
        const v = form.values;
        const result = await save.run({
            name: v.name.trim(),
            organizationType: v.organizationType,
            ...(v.address.trim() && { address: v.address.trim() }),
            ...(v.city.trim() && { city: v.city.trim() }),
            ...(v.country.trim() && { country: v.country.trim() }),
            ...(v.contactEmail.trim() && { contactEmail: v.contactEmail.trim() }),
            ...(v.phone.trim() && { phone: v.phone.trim() }),
        });
        if (result.ok) {
            auth.setOrganizationName(result.data.name);
            toast.success('Organization details saved.');
            onSaved();
        }
    }
    const fe = { ...save.fieldErrors, ...clientErrors };
    return (_jsxs(_Fragment, { children: [_jsx(PageHeader, { title: "Organization", description: editable ? 'Your organization’s profile.' : 'Manage your organization’s profile.' }), _jsxs("form", { onSubmit: submit, className: "card stack", noValidate: true, children: [_jsxs(FormGrid, { children: [_jsx(Field, { label: "Organization name", required: true, error: fe.name, children: _jsx(TextInput, { required: true, disabled: !editable, ...form.bind('name') }) }), _jsx(Field, { label: "Type", error: fe.organizationType, children: _jsx(SelectInput, { disabled: !editable, ...form.bind('organizationType'), children: TYPES.map((t) => _jsx("option", { children: t }, t)) }) }), _jsx(Field, { label: "Address", error: fe.address, children: _jsx(TextInput, { disabled: !editable, ...form.bind('address') }) }), _jsx(Field, { label: "City", error: fe.city, children: _jsx(TextInput, { disabled: !editable, ...form.bind('city') }) }), _jsx(Field, { label: "Country", error: fe.country, children: _jsx(TextInput, { disabled: !editable, ...form.bind('country') }) }), _jsx(Field, { label: "Contact e-mail", error: fe.contactEmail, children: _jsx(TextInput, { type: "email", disabled: !editable, ...form.bind('contactEmail') }) }), _jsx(Field, { label: "Phone", error: fe.phone, children: _jsx(TextInput, { type: "tel", disabled: !editable, ...form.bind('phone') }) })] }), _jsx(FormError, { error: save.error }), editable && _jsx("div", { className: "row", children: _jsx(Button, { type: "submit", loading: save.pending, children: "Save changes" }) })] })] }));
}
