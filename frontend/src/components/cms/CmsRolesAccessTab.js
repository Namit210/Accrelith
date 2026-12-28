"use client";

import { useEffect, useState } from "react";
import { Plus, Shield } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useToast } from "@/context/ToastContext";
import { ACCESS_LEVEL_LABELS, CMS_PERMISSIONS, formatCmsDate } from "@/lib/cms";
import { CMS_INPUT_CLASS, CmsDialog, CmsField } from "@/components/cms/CmsPrimitives";

export default function CmsRolesAccessTab({ canManageUsers, onUpdated }) {
  const toast = useToast();
  const [staff, setStaff] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [roleDefaults, setRoleDefaults] = useState({});
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [editMember, setEditMember] = useState(null);
  const [saving, setSaving] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);

  const [newForm, setNewForm] = useState({
    name: "",
    email: "",
    password: "",
    adminAccessLevel: "content_editor",
    adminDepartment: "Marketing",
    adminTitle: "Content Editor",
    adminPermissions: ["cms:pages", "cms:media", "cms:blog", "cms:faqs"],
  });

  const [editForm, setEditForm] = useState({
    adminAccessLevel: "content_editor",
    adminDepartment: "",
    adminTitle: "",
    adminPermissions: [],
  });

  async function load() {
    setReloadTick((t) => t + 1);
  }

  useEffect(() => {
    let active = true;
    const promises = [apiFetch("/admin/cms/audit")];
    if (canManageUsers) promises.push(apiFetch("/admin/cms/staff"));
    Promise.all(promises)
      .then(([auditRes, staffRes]) => {
        if (!active) return;
        setAuditLogs(auditRes.logs || []);
        if (staffRes) {
          setStaff(staffRes.staff || []);
          setRoleDefaults(staffRes.roleDefaults || {});
        }
      })
      .catch((err) => {
        if (active) toast.error(err.message || "Failed to load access control data");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [canManageUsers, reloadTick, toast]);

  function openEdit(member) {
    setEditMember(member);
    setEditForm({
      adminAccessLevel: member.adminAccessLevel || "super_admin",
      adminDepartment: member.adminDepartment || "",
      adminTitle: member.adminTitle || "",
      adminPermissions: Array.isArray(member.adminPermissions) ? [...member.adminPermissions] : [],
    });
  }

  function togglePerm(list, perm) {
    return list.includes(perm) ? list.filter((p) => p !== perm) : [...list, perm];
  }

  async function handleCreateStaff(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch("/admin/cms/staff", {
        method: "POST",
        body: JSON.stringify(newForm),
      });
      toast.success("Admin Department staff account created.");
      setCreateOpen(false);
      setNewForm({
        name: "",
        email: "",
        password: "",
        adminAccessLevel: "content_editor",
        adminDepartment: "Marketing",
        adminTitle: "Content Editor",
        adminPermissions: roleDefaults.content_editor || ["cms:pages", "cms:media", "cms:blog", "cms:faqs"],
      });
      await load();
      onUpdated?.();
    } catch (err) {
      toast.error(err.message || "Failed to create admin member");
    } finally {
      setSaving(false);
    }
  }

  async function handleUpdateStaff(e) {
    e.preventDefault();
    if (!editMember) return;
    setSaving(true);
    try {
      await apiFetch(`/admin/cms/staff/${editMember.id}`, {
        method: "PATCH",
        body: JSON.stringify(editForm),
      });
      toast.success(`Updated permissions for ${editMember.name}.`);
      setEditMember(null);
      await load();
      onUpdated?.();
    } catch (err) {
      toast.error(err.message || "Failed to update permissions");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      {canManageUsers ? (
        <div className="m3-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ececf1] pb-4">
            <div>
              <h2 className="text-base font-semibold text-[#141416]">
                Admin Department Roles &amp; Permissions ({staff.length})
              </h2>
              <p className="text-xs text-[#6d6f78]">
                Assign scoped CMS permissions so editors, HR, marketing, and compliance staff only change what they own.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="btn-m3-primary px-4 py-2 text-xs font-semibold"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Add Staff Admin
            </button>
          </div>

          {loading ? (
            <p className="mt-4 text-sm text-[#6d6f78]">Loading...</p>
          ) : (
            <div className="dash-table-wrap mt-4">
              <table className="dash-table">
                <thead>
                  <tr className="border-b border-[#ececf1] text-[11px] font-semibold uppercase tracking-wider text-[#6d6f78]">
                    <th className="py-2.5 pr-4">Staff Member</th>
                    <th className="py-2.5 pr-4">Access Level</th>
                    <th className="py-2.5 pr-4">Granted Scopes</th>
                    <th className="py-2.5">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {staff.map((m) => (
                    <tr key={m.id} className="border-b border-[#f2f2f6] last:border-b-0">
                      <th scope="row" className="py-3 pr-4 font-normal">
                        <p className="font-semibold text-[#141416]">{m.name}</p>
                        <p className="text-xs text-[#6d6f78]">
                          {m.email}
                          {m.adminDepartment ? ` · ${m.adminDepartment}` : ""}
                        </p>
                      </th>
                      <td data-label="Access Level" className="py-3 pr-4">
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#f2ecff] px-2.5 py-0.5 text-[11px] font-semibold text-[#4b29d6]">
                          <Shield className="h-3 w-3" aria-hidden="true" />
                          {ACCESS_LEVEL_LABELS[m.adminAccessLevel] || m.adminAccessLevel}
                        </span>
                      </td>
                      <td data-label="Granted Scopes" className="py-3 pr-4 text-xs text-[#52555f]">
                        {m.adminPermissions?.length || 0} / {CMS_PERMISSIONS.length} scopes
                      </td>
                      <td data-label="Actions" className="py-3">
                        <button
                          type="button"
                          onClick={() => openEdit(m)}
                          className="btn-m3-tonal px-3 py-1 text-[11px] font-semibold"
                        >
                          Manage Access
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="m3-card p-5 text-sm text-amber-800 bg-amber-50/70">
          Only administrators with the <code>cms:users</code> permission (Super Admins) can create staff accounts or modify CMS roles.
        </div>
      )}

      {/* CMS Audit Log */}
      <div className="m3-card p-5">
        <h2 className="text-base font-semibold text-[#141416]">CMS Change &amp; Security Audit Log</h2>
        <p className="mt-0.5 text-xs text-[#6d6f78]">
          Immutable record of recent CMS edits, uploads, publications, and role changes.
        </p>

        {auditLogs.length === 0 ? (
          <p className="mt-4 text-xs text-[#6d6f78]">No CMS changes recorded yet.</p>
        ) : (
          <ul className="mt-4 divide-y divide-[#f2f2f6]">
            {auditLogs.slice(0, 25).map((log) => (
              <li key={log._id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs">
                <div className="min-w-0">
                  <span className="mr-2 inline-block rounded-full bg-[#f5f1ff] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#4b29d6]">
                    {log.action}
                  </span>
                  <span className="font-medium text-[#141416]">{log.summary}</span>
                </div>
                <span className="shrink-0 text-[11px] text-[#6d6f78]">
                  {log.actorName || log.actorEmail} · {formatCmsDate(log.createdAt)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Create Staff Dialog */}
      <CmsDialog open={createOpen} onClose={() => setCreateOpen(false)} title="Add Admin Department Staff Member">
        <form onSubmit={handleCreateStaff} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <CmsField label="Full Name" id="st-name" required>
              <input id="st-name" required value={newForm.name} onChange={(e) => setNewForm((p) => ({ ...p, name: e.target.value }))} className={CMS_INPUT_CLASS} />
            </CmsField>
            <CmsField label="Work Email" id="st-email" required>
              <input id="st-email" type="email" required value={newForm.email} onChange={(e) => setNewForm((p) => ({ ...p, email: e.target.value }))} className={CMS_INPUT_CLASS} />
            </CmsField>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <CmsField label="Temporary Password (min 10 chars)" id="st-pass" required>
              <input id="st-pass" type="password" required minLength={10} autoComplete="new-password" value={newForm.password} onChange={(e) => setNewForm((p) => ({ ...p, password: e.target.value }))} className={CMS_INPUT_CLASS} />
            </CmsField>
            <CmsField label="Role Preset" id="st-role">
              <select
                id="st-role"
                value={newForm.adminAccessLevel}
                onChange={(e) => {
                  const nextLevel = e.target.value;
                  setNewForm((p) => ({
                    ...p,
                    adminAccessLevel: nextLevel,
                    adminPermissions: roleDefaults[nextLevel] ? [...roleDefaults[nextLevel]] : [],
                  }));
                }}
                className={CMS_INPUT_CLASS}
              >
                {Object.entries(ACCESS_LEVEL_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </select>
            </CmsField>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <CmsField label="Department" id="st-dept">
              <input id="st-dept" value={newForm.adminDepartment} onChange={(e) => setNewForm((p) => ({ ...p, adminDepartment: e.target.value }))} className={CMS_INPUT_CLASS} />
            </CmsField>
            <CmsField label="Job Title" id="st-title">
              <input id="st-title" value={newForm.adminTitle} onChange={(e) => setNewForm((p) => ({ ...p, adminTitle: e.target.value }))} className={CMS_INPUT_CLASS} />
            </CmsField>
          </div>
          <fieldset className="rounded-2xl border border-[#ececf1] bg-[#faf9fd] p-4">
            <legend className="px-1 text-xs font-semibold text-[#4b29d6]">Module Permissions</legend>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {CMS_PERMISSIONS.map((perm) => (
                <label key={perm.key} className="flex items-start gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={newForm.adminPermissions.includes(perm.key)}
                    onChange={() =>
                      setNewForm((p) => ({
                        ...p,
                        adminPermissions: togglePerm(p.adminPermissions, perm.key),
                      }))
                    }
                    className="mt-0.5 h-3.5 w-3.5 accent-[#5e3bee]"
                  />
                  <span>
                    <strong className="block text-[#141416]">{perm.label}</strong>
                    <span className="text-[10px] text-[#6d6f78]">{perm.description}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="flex justify-end gap-2 border-t border-[#ececf1] pt-4">
            <button type="button" onClick={() => setCreateOpen(false)} className="btn-m3-outlined px-4 py-2 text-xs">Cancel</button>
            <button type="submit" disabled={saving} className="btn-m3-primary px-5 py-2 text-xs font-semibold">{saving ? "Creating..." : "Create Staff Admin"}</button>
          </div>
        </form>
      </CmsDialog>

      {/* Edit Staff Permissions Dialog */}
      <CmsDialog open={Boolean(editMember)} onClose={() => setEditMember(null)} title={`Permissions: ${editMember?.name || ""}`} subtitle={editMember?.email}>
        {editMember && (
          <form onSubmit={handleUpdateStaff} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <CmsField label="Role Preset" id="ed-role">
                <select
                  id="ed-role"
                  value={editForm.adminAccessLevel}
                  onChange={(e) => {
                    const nextLevel = e.target.value;
                    setEditForm((p) => ({
                      ...p,
                      adminAccessLevel: nextLevel,
                      adminPermissions: roleDefaults[nextLevel] ? [...roleDefaults[nextLevel]] : [],
                    }));
                  }}
                  className={CMS_INPUT_CLASS}
                >
                  {Object.entries(ACCESS_LEVEL_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
              </CmsField>
              <CmsField label="Department" id="ed-dept">
                <input id="ed-dept" value={editForm.adminDepartment} onChange={(e) => setEditForm((p) => ({ ...p, adminDepartment: e.target.value }))} className={CMS_INPUT_CLASS} />
              </CmsField>
              <CmsField label="Title" id="ed-title">
                <input id="ed-title" value={editForm.adminTitle} onChange={(e) => setEditForm((p) => ({ ...p, adminTitle: e.target.value }))} className={CMS_INPUT_CLASS} />
              </CmsField>
            </div>
            <fieldset className="rounded-2xl border border-[#ececf1] bg-[#faf9fd] p-4">
              <legend className="px-1 text-xs font-semibold text-[#4b29d6]">Custom Permission Scopes</legend>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {CMS_PERMISSIONS.map((perm) => (
                  <label key={perm.key} className="flex items-start gap-2 text-xs">
                    <input
                      type="checkbox"
                      checked={editForm.adminPermissions.includes(perm.key)}
                      onChange={() =>
                        setEditForm((p) => ({
                          ...p,
                          adminPermissions: togglePerm(p.adminPermissions, perm.key),
                        }))
                      }
                      className="mt-0.5 h-3.5 w-3.5 accent-[#5e3bee]"
                    />
                    <span>
                      <strong className="block text-[#141416]">{perm.label}</strong>
                      <span className="text-[10px] text-[#6d6f78]">{perm.description}</span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="flex justify-end gap-2 border-t border-[#ececf1] pt-4">
              <button type="button" onClick={() => setEditMember(null)} className="btn-m3-outlined px-4 py-2 text-xs">Cancel</button>
              <button type="submit" disabled={saving} className="btn-m3-primary px-5 py-2 text-xs font-semibold">{saving ? "Saving..." : "Save Permissions"}</button>
            </div>
          </form>
        )}
      </CmsDialog>
    </div>
  );
}
