import { useState, useEffect } from "react";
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
  Shield,
  AlertCircle,
  RotateCw,
} from "lucide-react";
import Card, { CardHeader } from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Input from "../../components/ui/Input";
import Badge from "../../components/ui/Badge";
import LoadingSpinner from "../../components/ui/LoadingSpinner";
import toast from "react-hot-toast";

export const Profile = () => {
  const { user, updateUser } = useAuth();

  const [profileData, setProfileData] = useState(user);
  const [isLoadingProfile, setIsLoadingProfile] = useState(true);
  const [profileError, setProfileError] = useState(null);

  const [profileForm, setProfileForm] = useState({
    name: user?.name || "",
    email: user?.email || "",
  });
  const [isUpdatingProfile, setIsUpdatingProfile] = useState(false);

  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmNewPassword: "",
  });
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  const loadProfile = async () => {
    setIsLoadingProfile(true);
    setProfileError(null);
    try {
      const res = await userService.getProfile();
      if (res.success && res.user) {
        setProfileData(res.user);
        setProfileForm({
          name: res.user.name || "",
          email: res.user.email || "",
        });
        updateUser(res.user);
      }
    } catch (err) {
      const message = err.message || "Failed to load profile settings.";
      setProfileError(message);
      toast.error(message);
    } finally {
      setIsLoadingProfile(false);
    }
  };

  useEffect(() => {
    let active = true;
    const init = async () => {
      try {
        const res = await userService.getProfile();
        if (active && res.success && res.user) {
          setProfileData(res.user);
          setProfileForm({
            name: res.user.name || "",
            email: res.user.email || "",
          });
          updateUser(res.user);
          setProfileError(null);
        }
      } catch (err) {
        if (active) {
          setProfileError(err.message || "Failed to load profile settings.");
        }
      } finally {
        if (active) setIsLoadingProfile(false);
      }
    };
    init();
    return () => {
      active = false;
    };
  }, [updateUser]);

  const activeUser = profileData || user;
  const isGoogleUser = activeUser?.authProvider === "google";
  const requiresCurrentPassword = activeUser?.hasPassword ?? !isGoogleUser;

  const handleProfileChange = (e) => {
    setProfileForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handlePasswordChange = (e) => {
    setPasswordForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    const trimmedName = profileForm.name.trim();
    const trimmedEmail = profileForm.email.trim().toLowerCase();

    if (trimmedName.length < 2) {
      toast.error("Name must be at least 2 characters.");
      return;
    }

    if (!isGoogleUser && !trimmedEmail) {
      toast.error("Email address is required.");
      return;
    }

    setIsUpdatingProfile(true);
    try {
      const payload = isGoogleUser
        ? { name: trimmedName }
        : { name: trimmedName, email: trimmedEmail };

      const res = await userService.updateProfile(payload);
      if (res.success && res.user) {
        setProfileData(res.user);
        setProfileForm({
          name: res.user.name || "",
          email: res.user.email || "",
        });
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

    if (requiresCurrentPassword && !passwordForm.currentPassword) {
      toast.error("Current password is required.");
      return;
    }

    if (!passwordForm.newPassword || passwordForm.newPassword.length < 6) {
      toast.error("New password must be at least 6 characters.");
      return;
    }

    if (passwordForm.newPassword !== passwordForm.confirmNewPassword) {
      toast.error("New passwords do not match.");
      return;
    }

    setIsChangingPassword(true);
    try {
      const payload = {
        newPassword: passwordForm.newPassword,
      };
      if (requiresCurrentPassword) {
        payload.currentPassword = passwordForm.currentPassword;
      }

      const res = await userService.changePassword(payload);
      if (res.success) {
        toast.success(res.message || "Password updated successfully!");
        setPasswordForm({
          currentPassword: "",
          newPassword: "",
          confirmNewPassword: "",
        });
        setProfileData((prev) => (prev ? { ...prev, hasPassword: true } : prev));
        updateUser({ hasPassword: true });
      }
    } catch (err) {
      toast.error(err.message || "Failed to change password");
    } finally {
      setIsChangingPassword(false);
    }
  };

  if (isLoadingProfile) {
    return (
      <div className="py-20 flex justify-center">
        <LoadingSpinner size="lg" message="Loading profile & account settings..." />
      </div>
    );
  }

  if (profileError && !activeUser) {
    return (
      <Card className="p-8 text-center border-rose-200 max-w-md mx-auto my-12 space-y-3">
        <div className="w-11 h-11 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
          <AlertCircle className="w-6 h-6" />
        </div>
        <h3 className="text-base font-bold text-slate-900">Profile Unavailable</h3>
        <p className="text-xs text-rose-600">{profileError}</p>
        <Button variant="outline" size="sm" icon={RotateCw} onClick={loadProfile}>
          Retry
        </Button>
      </Card>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Profile &amp; Settings
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Manage your personal profile, sign-in method, and password security settings
          </p>
        </div>

        <Button variant="outline" size="sm" icon={RotateCw} onClick={loadProfile}>
          Refresh Profile
        </Button>
      </div>

      {/* User Info Overview Banner */}
      <Card className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 bg-gradient-to-r from-slate-950 via-slate-900 to-teal-950 text-white border-slate-800">
        <div className="flex items-center gap-4">
          {activeUser?.avatar ? (
            <img
              src={activeUser.avatar}
              alt={activeUser.name || "User avatar"}
              className="w-16 h-16 rounded-2xl object-cover border border-teal-500/40 shadow-inner"
            />
          ) : (
            <div className="w-16 h-16 rounded-2xl bg-teal-700/30 border border-teal-500/40 text-teal-300 flex items-center justify-center font-bold text-2xl shadow-inner">
              {activeUser?.name ? activeUser.name.charAt(0).toUpperCase() : "U"}
            </div>
          )}
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-xl font-bold tracking-tight text-white">
                {activeUser?.name || "User"}
              </h2>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-teal-500/20 text-teal-300 border border-teal-400/30">
                {activeUser?.role === "admin" ? "Administrator" : "Inspector"}
              </span>
              <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 inline-flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" /> {activeUser?.isActive === false ? "Inactive" : "Active"}
              </span>
            </div>
            <p className="text-xs text-slate-300 mt-1 flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5 text-slate-400" />
              {activeUser?.email}
            </p>
          </div>
        </div>

        <div className="text-xs text-slate-400 sm:text-right border-t sm:border-t-0 sm:border-l border-slate-800/80 pt-4 sm:pt-0 sm:pl-6 space-y-1">
          <p className="flex items-center sm:justify-end gap-1.5">
            <Calendar className="w-3.5 h-3.5" />
            Member since:{" "}
            <span className="text-white font-medium">
              {activeUser?.createdAt
                ? new Date(activeUser.createdAt).toLocaleDateString("en-IN", {
                    month: "short",
                    year: "numeric",
                  })
                : "—"}
            </span>
          </p>
          <p className="text-[11px] text-slate-400">
            Auth Method:{" "}
            <span className="text-teal-300 font-medium">
              {isGoogleUser ? "Google OAuth 2.0" : "Email & Password"}
            </span>
          </p>
        </div>
      </Card>

      {/* Account Permissions & Status Read-Only Summary */}
      <Card className="p-4 border-slate-200/80 bg-slate-50/70">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5 text-slate-700">
            <Shield className="w-4 h-4 text-teal-700 shrink-0" />
            <span>
              Account role (<strong>{activeUser?.role || "user"}</strong>) and activation status are administrator-managed and cannot be self-elevated.
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Badge variant={requiresCurrentPassword ? "success" : "info"}>
              {requiresCurrentPassword ? "Local Password Configured" : "No Local Password Set"}
            </Badge>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Personal Details Section */}
        <Card>
          <CardHeader
            title="Personal Details"
            subtitle={
              isGoogleUser
                ? "Update your display name (email is managed by Google Sign-In)"
                : "Update your full name and registered contact email"
            }
          />

          <form onSubmit={handleUpdateProfile} className="space-y-4 mt-4">
            <Input
              label="Full Name"
              name="name"
              required
              minLength={2}
              maxLength={80}
              icon={User}
              value={profileForm.name}
              onChange={handleProfileChange}
              disabled={isUpdatingProfile}
            />

            <Input
              label="Email Address"
              name="email"
              type="email"
              required={!isGoogleUser}
              icon={Mail}
              value={profileForm.email}
              onChange={handleProfileChange}
              disabled={isUpdatingProfile || isGoogleUser}
              helperText={
                isGoogleUser
                  ? "Managed via Google OAuth 2.0 and read-only here."
                  : undefined
              }
            />

            <div className="pt-2">
              <Button
                type="submit"
                variant="primary"
                isLoading={isUpdatingProfile}
                disabled={isUpdatingProfile}
              >
                Save Profile
              </Button>
            </div>
          </form>
        </Card>

        {/* Change / Set Password Section */}
        <Card>
          <CardHeader
            title={requiresCurrentPassword ? "Change Password" : "Set Local Password"}
            subtitle={
              requiresCurrentPassword
                ? "Verify your current password before setting a new one"
                : "Set an optional local password so you can also sign in with email"
            }
          />

          <form onSubmit={handleChangePassword} className="space-y-4 mt-4">
            {requiresCurrentPassword && (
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
                  disabled={isChangingPassword}
                />
                <button
                  type="button"
                  onClick={() => setShowCurrentPassword((prev) => !prev)}
                  className="absolute right-3 top-[34px] text-slate-400 hover:text-slate-600 p-1"
                  aria-label={showCurrentPassword ? "Hide current password" : "Show current password"}
                >
                  {showCurrentPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            )}

            <div className="relative">
              <Input
                label="New Password (min 6 chars)"
                name="newPassword"
                type={showNewPassword ? "text" : "password"}
                required
                minLength={6}
                maxLength={128}
                icon={KeyRound}
                placeholder="••••••••"
                value={passwordForm.newPassword}
                onChange={handlePasswordChange}
                disabled={isChangingPassword}
              />
              <button
                type="button"
                onClick={() => setShowNewPassword((prev) => !prev)}
                className="absolute right-3 top-[34px] text-slate-400 hover:text-slate-600 p-1"
                aria-label={showNewPassword ? "Hide new password" : "Show new password"}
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
              minLength={6}
              maxLength={128}
              icon={KeyRound}
              placeholder="••••••••"
              value={passwordForm.confirmNewPassword}
              onChange={handlePasswordChange}
              disabled={isChangingPassword}
            />

            <div className="pt-2">
              <Button
                type="submit"
                variant="outline"
                isLoading={isChangingPassword}
                disabled={isChangingPassword}
              >
                {requiresCurrentPassword ? "Update Password" : "Set Password"}
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </div>
  );
};

export default Profile;
