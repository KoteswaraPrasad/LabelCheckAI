import { useState } from "react";
import useAuth from "../../context/useAuth";
import userService from "../../services/userService";
import {
  User,
  Mail,
  KeyRound,
  CheckCircle2,
  Calendar,
  Lock,
  Eye,
  EyeOff,
} from "lucide-react";
import Card, { CardHeader } from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Input from "../../components/ui/Input";
import toast from "react-hot-toast";

export const Profile = () => {
  const { user, updateUser } = useAuth();

  // Profile Edit State
  const [profileForm, setProfileForm] = useState({
    name: user?.name || "",
    email: user?.email || "",
  });
  const [isUpdatingProfile, setIsUpdatingProfile] = useState(false);

  // Password Change State
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmNewPassword: "",
  });
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  const handleProfileChange = (e) => {
    setProfileForm({ ...profileForm, [e.target.name]: e.target.value });
  };

  const handlePasswordChange = (e) => {
    setPasswordForm({ ...passwordForm, [e.target.name]: e.target.value });
  };

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    if (!profileForm.name.trim() || !profileForm.email.trim()) {
      toast.error("Name and email are required.");
      return;
    }

    setIsUpdatingProfile(true);
    try {
      const res = await userService.updateProfile({
        name: profileForm.name.trim(),
        email: profileForm.email.trim().toLowerCase(),
      });

      if (res.success && res.user) {
        updateUser(res.user);
        toast.success("Profile updated successfully!");
      }
    } catch (err) {
      toast.error(err.message || "Failed to update profile");
    } finally {
      setIsUpdatingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();

    if (!passwordForm.currentPassword || !passwordForm.newPassword) {
      toast.error("Please provide both current and new passwords.");
      return;
    }

    if (passwordForm.newPassword.length < 6) {
      toast.error("New password must be at least 6 characters.");
      return;
    }

    if (passwordForm.newPassword !== passwordForm.confirmNewPassword) {
      toast.error("New passwords do not match.");
      return;
    }

    setIsChangingPassword(true);
    try {
      const res = await userService.changePassword({
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword,
      });

      if (res.success) {
        toast.success("Password changed successfully!");
        setPasswordForm({
          currentPassword: "",
          newPassword: "",
          confirmNewPassword: "",
        });
      }
    } catch (err) {
      toast.error(err.message || "Failed to change password");
    } finally {
      setIsChangingPassword(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Account Settings
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Manage your personal profile, credentials, and security settings
        </p>
      </div>

      {/* User Info Overview Banner */}
      <Card className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 bg-gradient-to-r from-slate-950 via-slate-900 to-teal-950 text-white border-slate-800">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-teal-700/30 border border-teal-500/40 text-teal-300 flex items-center justify-center font-bold text-2xl shadow-inner">
            {user?.name ? user.name.charAt(0).toUpperCase() : "U"}
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-xl font-bold tracking-tight text-white">
                {user?.name || "User"}
              </h2>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-teal-500/20 text-teal-300 border border-teal-400/30">
                {user?.role || "user"}
              </span>
              <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 inline-flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" /> Active
              </span>
            </div>
            <p className="text-xs text-slate-300 mt-1 flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5 text-slate-400" />
              {user?.email}
            </p>
          </div>
        </div>

        <div className="text-xs text-slate-400 sm:text-right border-t sm:border-t-0 sm:border-l border-slate-800/80 pt-4 sm:pt-0 sm:pl-6">
          <p className="flex items-center sm:justify-end gap-1.5">
            <Calendar className="w-3.5 h-3.5" />
            Member since:{" "}
            <span className="text-white font-medium">
              {user?.createdAt
                ? new Date(user.createdAt).toLocaleDateString("en-IN", {
                    month: "short",
                    year: "numeric",
                  })
                : "2026"}
            </span>
          </p>
        </div>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Personal Details Section */}
        <Card>
          <CardHeader
            title="Personal Details"
            subtitle="Update your full name and registered contact email"
          />

          <form onSubmit={handleUpdateProfile} className="space-y-4 mt-4">
            <Input
              label="Full Name"
              name="name"
              required
              icon={User}
              value={profileForm.name}
              onChange={handleProfileChange}
            />

            <Input
              label="Email Address"
              name="email"
              type="email"
              required
              icon={Mail}
              value={profileForm.email}
              onChange={handleProfileChange}
            />

            <div className="pt-2">
              <Button
                type="submit"
                variant="primary"
                isLoading={isUpdatingProfile}
              >
                Save Profile
              </Button>
            </div>
          </form>
        </Card>

        {/* Change Password Section */}
        <Card>
          <CardHeader
            title="Change Password"
            subtitle="Ensure your account is protected with a strong password"
          />

          <form onSubmit={handleChangePassword} className="space-y-4 mt-4">
            <div className="relative">
              <Input
                label="Current Password"
                name="currentPassword"
                type={showCurrentPassword ? "text" : "password"}
                required
                icon={Lock}
                placeholder="••••••••"
                value={passwordForm.currentPassword}
                onChange={handlePasswordChange}
              />
              <button
                type="button"
                onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                className="absolute right-3 top-[34px] text-slate-400 hover:text-slate-600 p-1"
                tabIndex={-1}
              >
                {showCurrentPassword ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>

            <div className="relative">
              <Input
                label="New Password (min 6 chars)"
                name="newPassword"
                type={showNewPassword ? "text" : "password"}
                required
                icon={KeyRound}
                placeholder="••••••••"
                value={passwordForm.newPassword}
                onChange={handlePasswordChange}
              />
              <button
                type="button"
                onClick={() => setShowNewPassword(!showNewPassword)}
                className="absolute right-3 top-[34px] text-slate-400 hover:text-slate-600 p-1"
                tabIndex={-1}
              >
                {showNewPassword ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>

            <Input
              label="Confirm New Password"
              name="confirmNewPassword"
              type={showNewPassword ? "text" : "password"}
              required
              icon={KeyRound}
              placeholder="••••••••"
              value={passwordForm.confirmNewPassword}
              onChange={handlePasswordChange}
            />

            <div className="pt-2">
              <Button
                type="submit"
                variant="outline"
                isLoading={isChangingPassword}
              >
                Update Password
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </div>
  );
};

export default Profile;
