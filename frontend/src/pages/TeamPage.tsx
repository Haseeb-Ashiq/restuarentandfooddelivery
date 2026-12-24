import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Field } from '../components/Layout'
import { useAppDispatch, useAppSelector } from '../store/hooks'
import { clearPeopleError, createUser, loadUsers, removeUser, saveUser } from '../store/slices/peopleSlice'
import type { StaffRole } from '../types'
import { alert, btn, btnDanger, btnGhost, btnSmall, kicker, panel, sheet, splitEven, stack, title } from '../ui'

const roles: StaffRole[] = ['admin', 'manager', 'waiter', 'cashier']

export function TeamPage() {
  const dispatch = useAppDispatch()
  const staff = useAppSelector((state) => state.auth.staff)
  const { users, error } = useAppSelector((state) => state.people)
  const [form, setForm] = useState({ name: '', email: '', password: '', phone: '', role: 'waiter' as StaffRole })
  const allowed = staff?.role === 'admin' || staff?.role === 'manager'
  const assignable = staff?.role === 'admin' ? roles : roles.filter((role) => role !== 'admin')

  useEffect(() => {
    void dispatch(loadUsers())
  }, [dispatch])

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    const result = await dispatch(createUser(form))
    if (createUser.fulfilled.match(result)) {
      setForm({ name: '', email: '', password: '', phone: '', role: 'waiter' })
    }
  }

  return (
    <div className={stack}>
      <div>
        <p className={kicker}>House</p>
        <h2 className={title}>Team</h2>
      </div>
      {!allowed && <p className={alert}>Listing the team needs a staff token. Creating accounts is limited to admin and manager.</p>}
      {error && (
        <p className={alert}>
          {error} <button className={`${btnGhost} ${btnSmall}`} onClick={() => dispatch(clearPeopleError())}>Dismiss</button>
        </p>
      )}
      {allowed && (
        <form className={`${panel} ${stack}`} onSubmit={onSubmit}>
          <div className={splitEven}>
            <Field label="Name"><input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required /></Field>
            <Field label="Phone"><input value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} /></Field>
          </div>
          <div className={splitEven}>
            <Field label="Email"><input type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} required /></Field>
            <Field label="Password"><input type="password" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} required /></Field>
          </div>
          <Field label="Role">
            <select value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value as StaffRole })}>
              {assignable.map((role) => <option key={role} value={role}>{role}</option>)}
            </select>
          </Field>
          <button className={`${btn} w-fit`}>Add teammate</button>
        </form>
      )}
      <div className={panel}>
        <table className={sheet}>
          <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Active</th><th></th></tr></thead>
          <tbody>
            {users.map((user) => (
              <tr key={user._id}>
                <td>{user.name}</td>
                <td>{user.email}</td>
                <td>
                  <select
                    className="rounded-xl border border-line bg-white px-3 py-2"
                    value={user.role}
                    disabled={!allowed || (staff?.role === 'manager' && user.role === 'admin')}
                    onChange={(event) =>
                      dispatch(saveUser({ id: user._id, body: { role: event.target.value as StaffRole } }))
                    }
                  >
                    {assignable.concat(user.role === 'customer' || user.role === 'admin' ? [user.role] : []).filter((role, index, list) => list.indexOf(role) === index).map((role) => (
                      <option key={role} value={role}>{role}</option>
                    ))}
                  </select>
                </td>
                <td>
                  {allowed ? (
                    <button
                      className={`${btnGhost} ${btnSmall}`}
                      onClick={() =>
                        dispatch(saveUser({ id: user._id, body: { isActive: user.isActive === false } }))
                      }
                    >
                      {user.isActive === false ? 'Activate' : 'Active'}
                    </button>
                  ) : user.isActive === false ? 'Pending' : 'Active'}
                </td>
                <td>
                  {allowed && user._id !== staff?._id && (
                    <button className={btnDanger} onClick={() => dispatch(removeUser(user._id))}>Delete</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
