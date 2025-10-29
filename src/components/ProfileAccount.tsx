import { useAuth } from '../contexts/AuthContext';
import UserActivityLog from './UserActivityLog';

export default function ProfileAccount() {
  const { user, profile } = useAuth();

  return (
    <div className="space-y-8">
      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Account Details</h2>
        <div className="grid sm:grid-cols-2 gap-4 text-sm">
          <div>
            <div className="text-gray-500">Full Name</div>
            <div className="font-medium text-gray-900">{profile?.full_name || '—'}</div>
          </div>
          <div>
            <div className="text-gray-500">Email</div>
            <div className="font-medium text-gray-900">{user?.email || '—'}</div>
          </div>
          <div>
            <div className="text-gray-500">Role</div>
            <div className="font-medium text-gray-900">{profile?.role || 'user'}</div>
          </div>
        </div>
      </div>

      <UserActivityLog />
    </div>
  );
}
