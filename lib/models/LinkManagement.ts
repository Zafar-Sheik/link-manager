// models/LinkManagement.ts
import mongoose, { Schema, Document, Types } from "mongoose";

export interface IOtherLink {
  name: string;
  link: string;
}

export interface ILinkManagement extends Document {
  clientName: string;
  clientEmail: string;
  clientPassword: string;
  clientGitHubLink: string;
  clientVercelLink?: string;
  otherLinks: IOtherLink[];
  created_at: Date;
  updated_at: Date;
}

const OtherLinkSchema = new Schema<IOtherLink>(
  {
    name: {
      type: String,
      required: [true, "Link name is required"],
      trim: true,
      maxlength: [100, "Link name cannot exceed 100 characters"],
    },
    link: {
      type: String,
      required: [true, "Link URL is required"],
      trim: true,
    },
  },
  { _id: false }
);

const LinkManagementSchema = new Schema<ILinkManagement>(
  {
    clientName: {
      type: String,
      required: [true, "Client name is required"],
      trim: true,
      maxlength: [100, "Client name cannot exceed 100 characters"],
    },

    clientEmail: {
      type: String,
      required: [true, "Client email is required"],
      trim: true,
      lowercase: true,
      match: [
        /^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/,
        "Please provide a valid email",
      ],
    },

    clientPassword: {
      type: String,
      required: [true, "Client password is required"],
      trim: true,
      minlength: [6, "Password must be at least 6 characters long"],
    },

    clientGitHubLink: {
      type: String,
      required: [true, "GitHub link is required"],
      trim: true,
    },

    clientVercelLink: {
      type: String,
      trim: true,
    },

    otherLinks: {
      type: [OtherLinkSchema],
      default: [],
    },
  },
  {
    timestamps: {
      createdAt: "created_at",
      updatedAt: "updated_at",
    },
  }
);

// Indexes
LinkManagementSchema.index({ clientName: 1 });
LinkManagementSchema.index({ clientEmail: 1 });
LinkManagementSchema.index({ created_at: -1 });
LinkManagementSchema.index({ "otherLinks.name": 1 });

// Virtuals
LinkManagementSchema.virtual("github_username").get(function (
  this: ILinkManagement
) {
  const match = this.clientGitHubLink.match(/github\.com\/([^\/]+)/);
  return match ? match[1] : null;
});

LinkManagementSchema.virtual("has_vercel_link").get(function (
  this: ILinkManagement
) {
  return !!this.clientVercelLink;
});

LinkManagementSchema.virtual("links_count").get(function (
  this: ILinkManagement
) {
  return 1 + (this.clientVercelLink ? 1 : 0) + this.otherLinks.length;
});

LinkManagementSchema.virtual("is_recent").get(function (this: ILinkManagement) {
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
  return this.created_at > sevenDaysAgo;
});

// Instance methods
LinkManagementSchema.methods.getClientInfo = function (): {
  clientName: string;
  clientEmail: string;
  githubUsername: string | null;
  totalLinks: number;
} {
  return {
    clientName: this.clientName,
    clientEmail: this.clientEmail,
    githubUsername: this.github_username,
    totalLinks: this.links_count,
  };
};

LinkManagementSchema.methods.findLinkByName = function (
  name: string
): IOtherLink | undefined {
  return this.otherLinks.find((link: IOtherLink) =>
    link.name.toLowerCase().includes(name.toLowerCase())
  );
};

// Static methods
LinkManagementSchema.statics.findByClientName = function (name: string) {
  return this.find({ clientName: new RegExp(name, "i") });
};

LinkManagementSchema.statics.findByClientEmail = function (email: string) {
  return this.find({ clientEmail: new RegExp(email, "i") });
};

LinkManagementSchema.statics.findByGitHubUsername = function (
  username: string
) {
  return this.find({
    clientGitHubLink: new RegExp(`github\\.com/${username}`, "i"),
  });
};

LinkManagementSchema.statics.getRecentEntries = function (days: number = 7) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return this.find({ created_at: { $gte: date } });
};

export default mongoose.models.LinkManagement ||
  mongoose.model<ILinkManagement>("LinkManagement", LinkManagementSchema);
