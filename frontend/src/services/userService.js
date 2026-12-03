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

  async getAllUsers(params = {}) {
    const response = await api.get("/users", { params });
    return response.data;
  },

  async getUserById(id) {
    const response = await api.get(`/users/${id}`);
    return response.data;
  },

  async updateUserByAdmin(id, data) {
    const response = await api.patch(`/users/${id}`, data);
    return response.data;
  },

  async deleteUser(id) {
    const response = await api.delete(`/users/${id}`);
    return response.data;
  },
};

export default userService;
