import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { fetchUser } from '../api/auth'
import { errorMessage } from '../api/client'
import { PageSpinner } from '../components/Spinner'
import { mediaUrl, when } from '../lib/format'
import type { StaffUser } from '../types'
import { alert, btnGhost, btnSmall, empty, kicker, muted, panel, pill, stack, title } from '../ui'

function ProfilePhoto({ user }: { user: StaffUser }) {
  const photo = mediaUrl(user.image?.url)
  const [failed, setFailed] = useState(false)
  const frame = 'size-40 shrink-0 overflow-hidden rounded-full border border-line sm:size-48'

  if (!photo || failed) {
    return (
      <div className={`${frame} grid place-items-center bg-linear-to-br from-[#efe2d0] to-[#d7c3a6] font-serif text-5xl text-ink-soft`}>
        {user.name.slice(0, 1)}
      </div>
    )
  }

  return (
    <img
      className={`${frame} bg-[#efe2d0] object-cover object-center`}
      src={photo}
      alt={user.name}
      onError={() => setFailed(true)}
    />
  )
}

export function TeamProfilePage() {
  const { id } = useParams()
  const [user, setUser] = useState<StaffUser | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!id) return
    let cancelled = false
    setLoading(true)
    setError(null)
    void fetchUser(id)
      .then((profile) => {
        if (!cancelled) setUser(profile)
      })
      .catch((reason: unknown) => {
        if (!cancelled) {
          setUser(null)
          setError(errorMessage(reason))
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [id])

  return (
    <div className={stack}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className={kicker}>House</p>
          <h2 className={title}>Team profile</h2>
        </div>
        <Link className={`${btnGhost} ${btnSmall}`} to="/staff/team">
          Back to team
        </Link>
      </div>
      {error && <p className={alert}>{error}</p>}
      {loading ? (
        <PageSpinner label="Loading profile…" />
      ) : !user ? (
        <p className={empty}>That teammate could not be found.</p>
      ) : (
        <article className={`${panel} grid gap-6`}>
          <div className="flex flex-wrap items-center gap-5">
            <ProfilePhoto user={user} />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-3">
                <h3 className="font-serif text-3xl font-medium">{user.name}</h3>
                <span className={pill(user.isActive === false ? 'pending' : 'available')}>
                  {user.isActive === false ? 'Pending' : 'Active'}
                </span>
              </div>
              <p className={`${muted} mt-1`}>{user.email}</p>
            </div>
          </div>
          <dl className="grid gap-3 sm:grid-cols-2">
            <div>
              <dt className={`${muted} text-sm`}>Role</dt>
              <dd className="capitalize">{user.role}</dd>
            </div>
            <div>
              <dt className={`${muted} text-sm`}>Phone</dt>
              <dd>{user.phone || '—'}</dd>
            </div>
            <div>
              <dt className={`${muted} text-sm`}>Joined</dt>
              <dd>{when(user.createdAt)}</dd>
            </div>
            <div>
              <dt className={`${muted} text-sm`}>Profile id</dt>
              <dd className="break-all">{user._id}</dd>
            </div>
          </dl>
        </article>
      )}
    </div>
  )
}
