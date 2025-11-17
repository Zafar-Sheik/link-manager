// app/link-management/page.tsx
"use client";

import { useState, useEffect } from "react";
import Link from "next/link";

interface OtherLink {
  name: string;
  link: string;
}

interface LinkEntry {
  _id: string;
  clientName: string;
  clientEmail: string;
  clientPassword: string;
  clientGitHubLink: string;
  clientVercelLink?: string;
  otherLinks: OtherLink[];
  created_at: string;
  updated_at: string;
}

export default function LinkManagementPage() {
  const [links, setLinks] = useState<LinkEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [copyMessage, setCopyMessage] = useState("");

  // Form states
  const [showForm, setShowForm] = useState(false);
  const [editingLink, setEditingLink] = useState<LinkEntry | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showPasswordsInTable, setShowPasswordsInTable] = useState(false);
  const [formData, setFormData] = useState({
    clientName: "",
    clientEmail: "",
    clientPassword: "",
    clientGitHubLink: "",
    clientVercelLink: "",
    otherLinks: [] as OtherLink[],
  });
  const [newOtherLink, setNewOtherLink] = useState({ name: "", link: "" });

  // Filter states
  const [filters, setFilters] = useState({
    clientName: "",
    clientEmail: "",
    hasVercel: "",
    recent: "",
  });

  // Fetch links from API - including passwords
  const fetchLinks = async () => {
    try {
      setLoading(true);
      const queryParams = new URLSearchParams();

      if (filters.clientName)
        queryParams.append("clientName", filters.clientName);
      if (filters.clientEmail)
        queryParams.append("clientEmail", filters.clientEmail);
      if (filters.hasVercel) queryParams.append("hasVercel", filters.hasVercel);
      if (filters.recent) queryParams.append("recent", filters.recent);

      const response = await fetch(`/api/link-management?${queryParams}`);
      const result = await response.json();

      if (result.success) {
        setLinks(result.data);
      } else {
        setError("Failed to fetch links");
      }
    } catch (err) {
      setError("Error fetching links");
      console.error("Error:", err);
    } finally {
      setLoading(false);
    }
  };

  // Special fetch to get passwords (since they're excluded from normal GET)
  const fetchLinksWithPasswords = async () => {
    try {
      setLoading(true);
      // We'll need to modify the API to include passwords or create a separate endpoint
      // For now, we'll use the same endpoint but this will need backend changes
      const response = await fetch(
        "/api/link-management?includePasswords=true"
      );
      const result = await response.json();

      if (result.success) {
        setLinks(result.data);
      }
    } catch (err) {
      console.error("Error fetching links with passwords:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLinks();
  }, [filters]);

  // Handle form input changes
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  // Handle adding new other link
  const handleAddOtherLink = () => {
    if (newOtherLink.name && newOtherLink.link) {
      setFormData((prev) => ({
        ...prev,
        otherLinks: [...prev.otherLinks, { ...newOtherLink }],
      }));
      setNewOtherLink({ name: "", link: "" });
    }
  };

  // Handle removing other link
  const handleRemoveOtherLink = (index: number) => {
    setFormData((prev) => ({
      ...prev,
      otherLinks: prev.otherLinks.filter((_, i) => i !== index),
    }));
  };

  // Reset form
  const resetForm = () => {
    setFormData({
      clientName: "",
      clientEmail: "",
      clientPassword: "",
      clientGitHubLink: "",
      clientVercelLink: "",
      otherLinks: [],
    });
    setNewOtherLink({ name: "", link: "" });
    setEditingLink(null);
    setShowForm(false);
    setShowPassword(false);
  };

  // Handle form submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    try {
      const url = "/api/link-management";
      const method = editingLink ? "PATCH" : "POST";

      // For updates, only include password if it was changed
      const body = editingLink
        ? {
            id: editingLink._id,
            ...formData,
            // If password is empty during edit, don't send it (keep existing)
            ...(formData.clientPassword ? {} : { clientPassword: undefined }),
          }
        : formData;

      const response = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });

      const result = await response.json();

      if (result.success) {
        setSuccess(
          editingLink
            ? "Link updated successfully!"
            : "Link created successfully!"
        );
        resetForm();
        fetchLinks(); // Refresh the list
      } else {
        setError(result.error || "Something went wrong");
      }
    } catch (err) {
      setError("Error saving link");
      console.error("Error:", err);
    }
  };

  // Handle edit
  const handleEdit = (link: LinkEntry) => {
    setFormData({
      clientName: link.clientName,
      clientEmail: link.clientEmail,
      clientPassword: "", // Don't pre-fill password for security
      clientGitHubLink: link.clientGitHubLink,
      clientVercelLink: link.clientVercelLink || "",
      otherLinks: link.otherLinks,
    });
    setEditingLink(link);
    setShowForm(true);
  };

  // Handle delete
  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this link entry?")) {
      return;
    }

    try {
      const response = await fetch("/api/link-management", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ id }),
      });

      const result = await response.json();

      if (result.success) {
        setSuccess("Link deleted successfully!");
        fetchLinks(); // Refresh the list
      } else {
        setError(result.error || "Failed to delete link");
      }
    } catch (err) {
      setError("Error deleting link");
      console.error("Error:", err);
    }
  };

  // Copy to clipboard function
  const copyToClipboard = async (text: string, type: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopyMessage(`${type} copied to clipboard!`);
      setTimeout(() => setCopyMessage(""), 2000);
    } catch (err) {
      setError("Failed to copy to clipboard");
    }
  };

  // Extract GitHub username from URL
  const getGitHubUsername = (url: string) => {
    const match = url.match(/github\.com\/([^\/]+)/);
    return match ? match[1] : "Unknown";
  };

  // Clear messages after 3 seconds
  useEffect(() => {
    if (error || success) {
      const timer = setTimeout(() => {
        setError("");
        setSuccess("");
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [error, success]);

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">Link Management</h1>
          <p className="mt-2 text-gray-600">
            Manage client credentials, GitHub, Vercel, and other links
          </p>
        </div>

        {/* Messages */}
        {error && (
          <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-md">
            <p className="text-red-800">{error}</p>
          </div>
        )}
        {success && (
          <div className="mb-4 p-4 bg-green-50 border border-green-200 rounded-md">
            <p className="text-green-800">{success}</p>
          </div>
        )}
        {copyMessage && (
          <div className="mb-4 p-4 bg-blue-50 border border-blue-200 rounded-md">
            <p className="text-blue-800">{copyMessage}</p>
          </div>
        )}

        {/* Filters */}
        <div className="mb-6 bg-white p-4 rounded-lg shadow">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Client Name
              </label>
              <input
                type="text"
                value={filters.clientName}
                onChange={(e) =>
                  setFilters((prev) => ({
                    ...prev,
                    clientName: e.target.value,
                  }))
                }
                placeholder="Search by name..."
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Client Email
              </label>
              <input
                type="email"
                value={filters.clientEmail}
                onChange={(e) =>
                  setFilters((prev) => ({
                    ...prev,
                    clientEmail: e.target.value,
                  }))
                }
                placeholder="Search by email..."
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Vercel Link
              </label>
              <select
                value={filters.hasVercel}
                onChange={(e) =>
                  setFilters((prev) => ({ ...prev, hasVercel: e.target.value }))
                }
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900"
              >
                <option value="">All</option>
                <option value="true">Has Vercel</option>
                <option value="false">No Vercel</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Recent Entries
              </label>
              <select
                value={filters.recent}
                onChange={(e) =>
                  setFilters((prev) => ({ ...prev, recent: e.target.value }))
                }
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900"
              >
                <option value="">All</option>
                <option value="true">Last 7 Days</option>
              </select>
            </div>
          </div>
        </div>

        {/* Action Bar */}
        <div className="mb-6 flex justify-between items-center">
          <div className="flex space-x-4">
            <button
              onClick={() => setShowForm(!showForm)}
              className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {showForm ? "Cancel" : "Add New Link"}
            </button>
            <button
              onClick={() => setShowPasswordsInTable(!showPasswordsInTable)}
              className={`px-4 py-2 rounded-md focus:outline-none focus:ring-2 ${
                showPasswordsInTable
                  ? "bg-green-600 text-white hover:bg-green-700 focus:ring-green-500"
                  : "bg-gray-200 text-gray-700 hover:bg-gray-300 focus:ring-gray-500"
              }`}
            >
              {showPasswordsInTable ? "Hide Passwords" : "Show Passwords"}
            </button>
          </div>
          <button
            onClick={fetchLinks}
            className="bg-gray-200 text-gray-700 px-4 py-2 rounded-md hover:bg-gray-300 focus:outline-none focus:ring-2 focus:ring-gray-500"
          >
            Refresh
          </button>
        </div>

        {/* Create/Edit Form */}
        {showForm && (
          <div className="mb-8 bg-white p-6 rounded-lg shadow">
            <h2 className="text-xl font-semibold mb-4 text-gray-900">
              {editingLink ? "Edit Link Entry" : "Create New Link Entry"}
            </h2>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Client Name *
                  </label>
                  <input
                    type="text"
                    name="clientName"
                    value={formData.clientName}
                    onChange={handleInputChange}
                    required
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Client Email *
                  </label>
                  <input
                    type="email"
                    name="clientEmail"
                    value={formData.clientEmail}
                    onChange={handleInputChange}
                    required
                    placeholder="client@example.com"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Client Password{" "}
                  {editingLink ? "(leave blank to keep current)" : "*"}
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    name="clientPassword"
                    value={formData.clientPassword}
                    onChange={handleInputChange}
                    required={!editingLink}
                    placeholder={editingLink ? "••••••" : "Enter password"}
                    minLength={6}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900 pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-600 hover:text-gray-800"
                  >
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </div>
                <p className="text-xs text-gray-500 mt-1">
                  Password must be at least 6 characters long
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    GitHub Link *
                  </label>
                  <input
                    type="url"
                    name="clientGitHubLink"
                    value={formData.clientGitHubLink}
                    onChange={handleInputChange}
                    required
                    placeholder="https://github.com/username/repo"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Vercel Link
                  </label>
                  <input
                    type="url"
                    name="clientVercelLink"
                    value={formData.clientVercelLink}
                    onChange={handleInputChange}
                    placeholder="https://project.vercel.app"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900"
                  />
                </div>
              </div>

              {/* Other Links */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Additional Links
                </label>
                <div className="space-y-2">
                  {formData.otherLinks.map((link, index) => (
                    <div key={index} className="flex items-center space-x-2">
                      <span className="text-sm text-gray-600 flex-1">
                        {link.name}: {link.link}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveOtherLink(index)}
                        className="text-red-600 hover:text-red-800"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                  <div className="flex space-x-2">
                    <input
                      type="text"
                      placeholder="Link name"
                      value={newOtherLink.name}
                      onChange={(e) =>
                        setNewOtherLink((prev) => ({
                          ...prev,
                          name: e.target.value,
                        }))
                      }
                      className="flex-1 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900"
                    />
                    <input
                      type="url"
                      placeholder="https://example.com"
                      value={newOtherLink.link}
                      onChange={(e) =>
                        setNewOtherLink((prev) => ({
                          ...prev,
                          link: e.target.value,
                        }))
                      }
                      className="flex-1 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900"
                    />
                    <button
                      type="button"
                      onClick={handleAddOtherLink}
                      className="bg-green-600 text-white px-4 py-2 rounded-md hover:bg-green-700"
                    >
                      Add
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex space-x-3">
                <button
                  type="submit"
                  className="bg-blue-600 text-white px-6 py-2 rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {editingLink ? "Update" : "Create"}
                </button>
                <button
                  type="button"
                  onClick={resetForm}
                  className="bg-gray-200 text-gray-700 px-6 py-2 rounded-md hover:bg-gray-300 focus:outline-none focus:ring-2 focus:ring-gray-500"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Links List */}
        <div className="bg-white rounded-lg shadow overflow-hidden">
          {loading ? (
            <div className="p-8 text-center">
              <p className="text-gray-600">Loading links...</p>
            </div>
          ) : links.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-gray-600">
                No links found. Create your first link entry!
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Client
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Email
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Password
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      GitHub
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Vercel
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Additional Links
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Created
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {links.map((link) => (
                    <tr key={link._id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm font-medium text-gray-900">
                          {link.clientName}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <button
                          onClick={() =>
                            copyToClipboard(link.clientEmail, "Email")
                          }
                          className="text-sm text-blue-600 hover:text-blue-800 cursor-pointer bg-transparent border-none text-left p-0"
                          title="Click to copy email"
                        >
                          {link.clientEmail}
                        </button>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <button
                          onClick={() =>
                            copyToClipboard(link.clientPassword, "Password")
                          }
                          className={`text-sm cursor-pointer bg-transparent border-none text-left p-0 ${
                            showPasswordsInTable
                              ? "text-green-600 hover:text-green-800"
                              : "text-gray-500 hover:text-gray-700"
                          }`}
                          title="Click to copy password"
                        >
                          {showPasswordsInTable
                            ? link.clientPassword
                            : "••••••"}
                        </button>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <Link
                          href={link.clientGitHubLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-sm text-blue-600 hover:text-blue-800"
                        >
                          {getGitHubUsername(link.clientGitHubLink)}
                        </Link>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        {link.clientVercelLink ? (
                          <Link
                            href={link.clientVercelLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-sm text-green-600 hover:text-green-800"
                          >
                            View Site
                          </Link>
                        ) : (
                          <span className="text-sm text-gray-500">
                            No Vercel link
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <div className="text-sm text-gray-900">
                          {link.otherLinks.length > 0 ? (
                            <div className="space-y-1">
                              {link.otherLinks
                                .slice(0, 2)
                                .map((otherLink, index) => (
                                  <div key={index}>
                                    <Link
                                      href={otherLink.link}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="text-blue-600 hover:text-blue-800"
                                    >
                                      {otherLink.name}
                                    </Link>
                                  </div>
                                ))}
                              {link.otherLinks.length > 2 && (
                                <span className="text-gray-500">
                                  +{link.otherLinks.length - 2} more
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-gray-500">None</span>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {new Date(link.created_at).toLocaleDateString()}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                        <button
                          onClick={() => handleEdit(link)}
                          className="text-blue-600 hover:text-blue-800 mr-4"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => handleDelete(link._id)}
                          className="text-red-600 hover:text-red-800"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Stats */}
        {!loading && links.length > 0 && (
          <div className="mt-6 text-sm text-gray-600">
            Showing {links.length} link{links.length !== 1 ? "s" : ""}
            {showPasswordsInTable && " - Passwords are visible"}
          </div>
        )}
      </div>
    </div>
  );
}
