import { matches } from "../../utils/search"
import { KeyIcon, PlusIcon, TrashIcon } from "@phosphor-icons/react"
import { useEffect, useState } from "react"
import Table, { ColumnOverride, RowActionsMenu } from "../../components/Table"
import UserFormModal, { UserFormValues } from "../../forms/user"
import { Base } from "../../components/core"
import { Get, Post, Put, DeleteReq } from "../../api/index"
import { notifySuccess, pretty, notifyInvite } from "../../utils/notify"
import CredentialsModal, { Credentials } from "../../components/CredentialsModal"
import Modal from "../../components/Modal"
import Person from "../../components/Person"
import Switch from "../../components/Switch"

export interface User extends Base {
  name: string
  email: string
  phone: string
  /** Key of the profile photo ("" for none), see utils/photo.ts. */
  photo?: string
  role: string
  /** invited (hasn't signed in yet) | active | external (own account). */
  status?: string
  canResetPassword?: boolean
  mustChangePassword?: boolean
}

interface MemberCreatedResponse {
  member: User
  credentials?: Credentials | null
  email: string
  emailMessage?: string
}

interface UserListResponse {
  users: User[]
}

const Users = () => {
  const [users, setUsers] = useState<User[]>([])
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const [search, setSearch] = useState("")
  const [modalOpen, setModalOpen] = useState(false)
  const [editingUser, setEditingUser] = useState<User | null>(null)
  const [selectedUsers, setSelectedUsers] = useState<User[]>([])

  // Sign-in details to share once (after create or reset).
  const [shared, setShared] = useState<{ user: User; credentials: Credentials; email: string; emailMessage?: string; reset: boolean } | null>(null)
  const [resetting, setResetting] = useState<User | null>(null)
  const [resetEmail, setResetEmail] = useState(true)
  const [resetBusy, setResetBusy] = useState(false)

  const resetCredentials = async () => {
    if (!resetting) return
    setResetBusy(true)
    try {
      const res = await Post<MemberCreatedResponse, { sendEmail: boolean }>(`users/${resetting.ID}/credentials`, { sendEmail: resetEmail }, { timeoutMs: 30_000 })
      if (res.status >= 400) return
      setUsers(prev => prev.map(u => (u.ID === resetting.ID ? res.data.member : u)))
      if (res.data.credentials) setShared({ user: res.data.member, credentials: res.data.credentials, email: res.data.email, reset: true })
      notifyInvite(res.data.email, res.data.emailMessage)
      setResetting(null)
    } catch {
      // already shown as a toast by the API client
    } finally {
      setResetBusy(false)
    }
  }

  const loadUsers = async () => {
    setLoading(true)
    try {
      const res = await Get<UserListResponse>("users")
      if (res.status < 400) {
        setUsers(res.data.users ?? [])
      }
    } catch {
            // already shown as a toast by the API client
        } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadUsers()
  }, [])

  // Tolerate partial rows (e.g. a member just created, before the list reloads).
  const filteredUsers = users.filter(u => matches(search, u?.name, u?.email, u?.phone, u?.role))

  const handleSubmit = async (values: UserFormValues) => {
    setSubmitting(true)
    try {
      if (editingUser) {
        const res = await Put<User, UserFormValues>(`users/${editingUser.ID}`, values)
        if (res.status >= 400) {
          return
        } else {
                    notifySuccess(pretty(res.msg))
                }
        setUsers(prev => prev.map(u => (u.ID === editingUser.ID ? res.data : u)))
      } else {
        const res = await Post<MemberCreatedResponse, UserFormValues>("users", values, { timeoutMs: 30_000 })
        if (res.status >= 400) {
          return
        } else {
                    notifySuccess(pretty(res.msg))
                }
        const { member, credentials, email, emailMessage } = res.data
        setUsers(prev => [...prev.filter(u => u.ID !== member.ID), member])
        if (credentials) setShared({ user: member, credentials, email, emailMessage, reset: false })
        notifyInvite(email, emailMessage)
      }
      setModalOpen(false)
    } catch {
            // already shown as a toast by the API client
        } finally {
      setSubmitting(false)
    }
  }

  const deleteUser = async (user: User) => {
    const prevUsers = users
    setUsers(prev => prev.filter(u => u.ID !== user.ID))
    try {
      const res = await DeleteReq<null>(`users/${user.ID}`)
      if (res.status >= 400) {
        setUsers(prevUsers)
      } else {
                    notifySuccess(pretty(res.msg))
                }
    } catch {
      setUsers(prevUsers)
    }
  }

  // Rows stay until the server confirms, so the button can show progress.
  const deleteSelected = async () => {
    const ids = selectedUsers.map(u => u.ID)
    setDeleting(true)
    try {
      const res = await Post<null, { ids: number[] }>("users/bulk-delete", { ids: ids as number[] })
      if (res.status < 400) {
        notifySuccess(pretty(res.msg))
        setUsers(prev => prev.filter(u => !ids.includes(u.ID)))
        setSelectedUsers([])
      }
    } catch {
      // already shown as a toast by the API client
    } finally {
      setDeleting(false)
    }
  }

  const overrides: Partial<Record<keyof User, ColumnOverride<User>>> = {
    email: { hidden: true },
    photo: { hidden: true },
    name: {
      label: "Name",
      render: (_v, row) => (
        <Person name={row.name} photo={row.photo} sub={row.email} />
      ),
    },
    phone: { label: "Phone" },
    canResetPassword: { hidden: true },
    mustChangePassword: { hidden: true },
    status: {
      label: "Status",
      render: (_v, row) => {
        const s = row.status ?? "active"
        const tone =
          s === "invited" ? "bg-orange-400/15 text-orange-500" : s === "external" ? "bg-text/[0.06] text-text/60" : "bg-primary/15 text-primary"
        const label = s === "invited" ? "Invited" : s === "external" ? "Own account" : "Active"
        return <span className={`inline-flex items-center px-2.5 py-1 rounded-md text-xs font-medium ${tone}`}>{label}</span>
      },
    },
    role: {
      label: "Role",
      render: (_v, row) => (
        <span className="inline-flex items-center px-3 py-1.5 rounded-lg bg-paper font-medium">
          {row.role}
        </span>
      ),
    },
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h3 className="text-xl font-semibold">Team</h3>
        <p className="text-sm text-text/40">Invite agents to sell vouchers from their own portal, and share their sign-in details.</p>
      </div>


      <div className="py-4 flex gap-3">
        {selectedUsers.length > 0 ? (
          <div className="flex flex-wrap items-center justify-between w-full gap-3">
            <span className="text-sm text-text/60">
              {selectedUsers.length} user{selectedUsers.length > 1 ? "s" : ""} selected
            </span>
            <div className="flex gap-3">
              <button type="button" onClick={() => setSelectedUsers([])} disabled={deleting} className="h-11 px-5 rounded-lg text-text/70 disabled:opacity-50 bg-text/[0.04]">
                Cancel
              </button>
              <button type="button" onClick={deleteSelected} disabled={deleting} className="flex items-center gap-2 h-11 px-5 rounded-lg bg-danger text-paper disabled:opacity-60">
                <TrashIcon size={16} weight="fill" />
                {deleting ? "Deleting…" : "Delete selected"}
              </button>
            </div>
          </div>
        ) : (
          <>
            <input
              className="bg-field flex-1 min-w-0 rounded-lg h-12 p-4 outline-none"
              placeholder="search for users"
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
            <button
              type="button"
              onClick={() => {
                setEditingUser(null)
                setModalOpen(true)
              }}
              className="flex items-center gap-2 sm:gap-3 px-3 sm:px-4 h-12 bg-primary rounded-lg text-paper whitespace-nowrap shrink-0"
            >
              <PlusIcon />
              <span>Add member</span>
            </button>
          </>
        )}
      </div>


      <Table
                loading={loading}
        data={filteredUsers}
        overrides={overrides}
        onSelectionChange={setSelectedUsers}
        renderRowActions={user => (
          <RowActionsMenu
            onEdit={() => {
              setEditingUser(user)
              setModalOpen(true)
            }}
            actions={
              user.canResetPassword
                ? [{ label: "New sign-in details", icon: <KeyIcon size={16} />, onClick: () => { setResetEmail(true); setResetting(user) } }]
                : []
            }
            onDelete={() => deleteUser(user)}
          />
        )}
      />

      <UserFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSubmit={handleSubmit}
        initialValue={editingUser}
        submitting={submitting}
      />

      <CredentialsModal
        open={Boolean(shared)}
        onClose={() => setShared(null)}
        credentials={shared?.credentials ?? null}
        name={shared?.user.name}
        phone={shared?.user.phone}
        role={shared?.user.role}
        emailState={shared?.email}
        emailMessage={shared?.emailMessage}
        reset={shared?.reset}
      />

      <Modal
        open={Boolean(resetting)}
        onClose={() => setResetting(null)}
        actions={
          <div className="flex gap-3 justify-end w-full">
            <button type="button" onClick={() => setResetting(null)} className="h-11 px-5 rounded-lg bg-text/[0.04]">Cancel</button>
            <button type="button" disabled={resetBusy} onClick={resetCredentials} className="h-11 px-5 rounded-lg bg-primary text-paper disabled:opacity-60">
              {resetBusy ? "Generating…" : "Generate"}
            </button>
          </div>
        }
      >
        <div className="flex flex-col gap-4 p-1 max-w-md">
          <div>
            <h3 className="text-lg font-semibold">New sign-in details</h3>
            <p className="text-sm text-text/50">
              {resetting?.name} gets a new temporary password; the old one stops working. They'll choose their own when they next sign in.
            </p>
          </div>
          <div className="flex items-center justify-between gap-4 rounded-lg bg-text/[0.03] px-4 py-3">
            <p className="text-sm">Also email them to {resetting?.email}</p>
            <Switch checked={resetEmail} onChange={setResetEmail} aria-label="Email the new details" />
          </div>
        </div>
      </Modal>
    </div>
  )
}

export default Users