import { PlusIcon, TrashIcon } from "@phosphor-icons/react"
import { useEffect, useState } from "react"
import Table, { ColumnOverride, RowActionsMenu } from "../../components/Table"
import UserFormModal, { UserFormValues } from "../../forms/user"
import { Base } from "../../components/core"
import { Get, Post, Put, DeleteReq } from "../../api/index"

export interface User extends Base {
  name: string
  email: string
  phone: string
  role: string
}

interface UserListResponse {
  users: User[]
}

const Users = () => {
  const [users, setUsers] = useState<User[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const [search, setSearch] = useState("")
  const [modalOpen, setModalOpen] = useState(false)
  const [editingUser, setEditingUser] = useState<User | null>(null)
  const [selectedUsers, setSelectedUsers] = useState<User[]>([])

  const loadUsers = async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await Get<UserListResponse>("users")
      if (res.status >= 400) {
        setError(res.msg)
      } else {
        setUsers(res.data.users ?? [])
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "failed to load users")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadUsers()
  }, [])

  const filteredUsers = users.filter(u => u.name.toLowerCase().includes(search.toLowerCase()))

  const handleSubmit = async (values: UserFormValues) => {
    setSubmitting(true)
    setError(null)
    try {
      if (editingUser) {
        const res = await Put<User, UserFormValues>(`users/${editingUser.ID}`, values)
        if (res.status >= 400) {
          setError(res.msg)
          return
        }
        setUsers(prev => prev.map(u => (u.ID === editingUser.ID ? res.data : u)))
      } else {
        const res = await Post<User, UserFormValues>("users", values)
        if (res.status >= 400) {
          setError(res.msg)
          return
        }
        setUsers(prev => [...prev, res.data])
      }
      setModalOpen(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : "failed to save user")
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
        setError(res.msg)
        setUsers(prevUsers)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "failed to remove user")
      setUsers(prevUsers)
    }
  }

  const deleteSelected = async () => {
    const ids = selectedUsers.map(u => u.ID)
    const prevUsers = users
    setUsers(prev => prev.filter(u => !ids.includes(u.ID)))
    try {
      const res = await Post<null, { ids: number[] }>("users/bulk-delete", { ids: ids as number[] })
      if (res.status >= 400) {
        setError(res.msg)
        setUsers(prevUsers)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "failed to remove users")
      setUsers(prevUsers)
    } finally {
      setSelectedUsers([])
    }
  }

  const overrides: Partial<Record<keyof User, ColumnOverride<User>>> = {
    email: { hidden: true },
    name: {
      label: "Name",
      render: (_v, row) => (
        <div>
          <div className="">{row.name}</div>
          <div className="text-xs text-text/40">{row.email}</div>
        </div>
      ),
    },
    phone: { label: "Phone" },
    role: {
      label: "Role",
      render: (_v, row) => (
        <span className="inline-flex items-center px-3 py-1.5 rounded-lg bg-paper  font-medium">
          {row.role}
        </span>
      ),
    },
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h3 className="text-xl font-semibold">Users</h3>
        <p className="text-sm text-text/40">manage platform users and their roles</p>
      </div>

      {error && (
        <div className="rounded bg-danger/10 text-danger text-sm px-4 py-3 flex items-center justify-between">
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)} className="text-danger/60">
            dismiss
          </button>
        </div>
      )}

      <div className="py-4 border-b flex gap-3 border-text/10">
        {selectedUsers.length > 0 ? (
          <div className="flex items-center justify-between w-full gap-3">
            <span className="text-sm text-text/60">
              {selectedUsers.length} user{selectedUsers.length > 1 ? "s" : ""} selected
            </span>
            <div className="flex gap-3">
              <button type="button" onClick={() => setSelectedUsers([])} className="h-11 px-5 rounded border border-text/10 text-text/70">
                Cancel
              </button>
              <button type="button" onClick={deleteSelected} className="flex items-center gap-2 h-11 px-5 rounded bg-danger text-paper">
                <TrashIcon size={16} weight="fill" />
                Delete selected
              </button>
            </div>
          </div>
        ) : (
          <>
            <input
              className="bg-pale flex-1 rounded h-12 p-4 outline-none"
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
              className="flex items-center gap-3 p-4 h-12 bg-primary rounded text-paper"
            >
              <PlusIcon />
              <span>Add user</span>
            </button>
          </>
        )}
      </div>

      {loading && <p className="text-sm text-text/40">Loading users…</p>}

      <Table
        data={filteredUsers}
        overrides={overrides}
        onSelectionChange={setSelectedUsers}
        renderRowActions={user => (
          <RowActionsMenu
            onEdit={() => {
              setEditingUser(user)
              setModalOpen(true)
            }}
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
    </div>
  )
}

export default Users