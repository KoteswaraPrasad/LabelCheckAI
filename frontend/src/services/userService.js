import api from "./api";

export const userService = {
  async getProfile() {
    const response = await api.get("/users/profile");
    return response.data;
  },

  async updateProfile(profileData) {
    const response = await api.put("/users/profile", profileData);
    return response.data;
  },

  async changePassword(passwordData) {
    const response = await api.patch("/users/change-password", passwordData);
    return response.data;
  },
};

export default userService;

