// app/api/link-management/route.ts
import connectDB from "@/lib/db";
import LinkManagement from "@/lib/models/LinkManagement";
import { NextRequest, NextResponse } from "next/server";

// GET all link entries with optional filtering
export async function GET(req: NextRequest) {
  try {
    await connectDB();

    const { searchParams } = new URL(req.url);
    const clientName = searchParams.get("clientName");
    const clientEmail = searchParams.get("clientEmail");
    const hasVercel = searchParams.get("hasVercel");
    const recent = searchParams.get("recent");
    const githubUsername = searchParams.get("githubUsername");

    // Build filter object
    const filter: any = {};

    if (clientName) {
      filter.clientName = new RegExp(clientName, "i");
    }

    if (clientEmail) {
      filter.clientEmail = new RegExp(clientEmail, "i");
    }

    if (hasVercel === "true") {
      filter.clientVercelLink = { $exists: true, $ne: "" };
    } else if (hasVercel === "false") {
      filter.clientVercelLink = { $in: [null, ""] };
    }

    if (recent === "true") {
      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
      filter.created_at = { $gte: sevenDaysAgo };
    }

    if (githubUsername) {
      filter.clientGitHubLink = new RegExp(githubUsername, "i");
    }

    const links = await LinkManagement.find(filter)
      .sort({ created_at: -1 })
      .select("-__v -clientPassword"); // Exclude password from GET responses

    return NextResponse.json(
      {
        success: true,
        data: links,
        count: links.length,
      },
      { status: 200 }
    );
  } catch (err) {
    console.error("Error fetching link entries:", err);
    return NextResponse.json(
      {
        success: false,
        error: "Internal server error",
      },
      { status: 500 }
    );
  }
}

// CREATE new link entry
export async function POST(req: NextRequest) {
  try {
    await connectDB();

    // Validate request body
    const body = await req.json();

    const {
      clientName,
      clientEmail,
      clientPassword,
      clientGitHubLink,
      clientVercelLink,
      otherLinks,
    } = body;

    // Required field validation
    if (!clientName || !clientEmail || !clientPassword || !clientGitHubLink) {
      return NextResponse.json(
        {
          success: false,
          error: "Client name, email, password, and GitHub link are required",
        },
        { status: 400 }
      );
    }

    // Validate email format
    const emailRegex = /^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/;
    if (!emailRegex.test(clientEmail)) {
      return NextResponse.json(
        {
          success: false,
          error: "Please provide a valid email address",
        },
        { status: 400 }
      );
    }

    // Validate password length
    if (clientPassword.length < 6) {
      return NextResponse.json(
        {
          success: false,
          error: "Password must be at least 6 characters long",
        },
        { status: 400 }
      );
    }

    // Check for duplicate client name or email (case insensitive)
    const existingClient = await LinkManagement.findOne({
      $or: [
        { clientName: new RegExp(`^${clientName}$`, "i") },
        { clientEmail: new RegExp(`^${clientEmail}$`, "i") },
      ],
    });

    if (existingClient) {
      const field =
        existingClient.clientName.toLowerCase() === clientName.toLowerCase()
          ? "name"
          : "email";
      return NextResponse.json(
        {
          success: false,
          error: `A client with this ${field} already exists`,
        },
        { status: 400 }
      );
    }

    // Create new link entry
    const linkEntry = await LinkManagement.create({
      clientName,
      clientEmail,
      clientPassword,
      clientGitHubLink,
      clientVercelLink: clientVercelLink || "",
      otherLinks: otherLinks || [],
    });

    // Return without internal fields and password
    const linkResponse = linkEntry.toObject();
    delete linkResponse.__v;
    delete linkResponse.clientPassword;

    return NextResponse.json(
      {
        success: true,
        message: "Link entry created successfully",
        data: linkResponse,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Error creating link entry:", err);

    // Handle mongoose validation errors
    if (err instanceof Error && err.name === "ValidationError") {
      return NextResponse.json(
        {
          success: false,
          error: "Validation error: " + err.message,
        },
        { status: 400 }
      );
    }

    // Handle duplicate key errors
    if (
      err instanceof Error &&
      err.name === "MongoServerError" &&
      (err as any).code === 11000
    ) {
      return NextResponse.json(
        {
          success: false,
          error: "A client with this name or email already exists",
        },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        success: false,
        error: "Internal server error",
      },
      { status: 500 }
    );
  }
}

// UPDATE link entry
export async function PATCH(req: NextRequest) {
  try {
    await connectDB();

    // Validate request body
    const body = await req.json();
    const { id, ...updateData } = body;

    if (!id) {
      return NextResponse.json(
        {
          success: false,
          error: "Link entry ID is required",
        },
        { status: 400 }
      );
    }

    // Check if link entry exists
    const existingLink = await LinkManagement.findById(id);
    if (!existingLink) {
      return NextResponse.json(
        {
          success: false,
          error: "Link entry not found",
        },
        { status: 404 }
      );
    }

    // Validate email format if provided
    if (updateData.clientEmail) {
      const emailRegex = /^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/;
      if (!emailRegex.test(updateData.clientEmail)) {
        return NextResponse.json(
          {
            success: false,
            error: "Please provide a valid email address",
          },
          { status: 400 }
        );
      }
    }

    // Validate password length if provided
    if (updateData.clientPassword && updateData.clientPassword.length < 6) {
      return NextResponse.json(
        {
          success: false,
          error: "Password must be at least 6 characters long",
        },
        { status: 400 }
      );
    }

    // Validate otherLinks structure if provided
    if (updateData.otherLinks && Array.isArray(updateData.otherLinks)) {
      for (const link of updateData.otherLinks) {
        if (!link.name || !link.link) {
          return NextResponse.json(
            {
              success: false,
              error: "Each other link must have both name and link properties",
            },
            { status: 400 }
          );
        }
      }
    }

    // Check for duplicate client name or email if being updated
    if (updateData.clientName || updateData.clientEmail) {
      const existingClient = await LinkManagement.findOne({
        $or: [
          {
            clientName: new RegExp(
              `^${updateData.clientName || existingLink.clientName}$`,
              "i"
            ),
          },
          {
            clientEmail: new RegExp(
              `^${updateData.clientEmail || existingLink.clientEmail}$`,
              "i"
            ),
          },
        ],
        _id: { $ne: id }, // Exclude current document
      });

      if (existingClient) {
        const field =
          existingClient.clientName.toLowerCase() ===
          (updateData.clientName || existingLink.clientName).toLowerCase()
            ? "name"
            : "email";
        return NextResponse.json(
          {
            success: false,
            error: `Another client with this ${field} already exists`,
          },
          { status: 400 }
        );
      }
    }

    // Update link entry
    const updatedLink = await LinkManagement.findByIdAndUpdate(id, updateData, {
      new: true, // Return updated document
      runValidators: true, // Run schema validators
    }).select("-__v -clientPassword"); // Exclude password from response

    return NextResponse.json(
      {
        success: true,
        message: "Link entry updated successfully",
        data: updatedLink,
      },
      { status: 200 }
    );
  } catch (err) {
    console.error("Error updating link entry:", err);

    // Handle mongoose validation errors
    if (err instanceof Error && err.name === "ValidationError") {
      return NextResponse.json(
        {
          success: false,
          error: "Validation error: " + err.message,
        },
        { status: 400 }
      );
    }

    // Handle duplicate key errors
    if (
      err instanceof Error &&
      err.name === "MongoServerError" &&
      (err as any).code === 11000
    ) {
      return NextResponse.json(
        {
          success: false,
          error: "Another client with this name or email already exists",
        },
        { status: 400 }
      );
    }

    // Handle cast errors (invalid ObjectId)
    if (err instanceof Error && err.name === "CastError") {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid ID format",
        },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        success: false,
        error: "Internal server error",
      },
      { status: 500 }
    );
  }
}

// DELETE link entry
export async function DELETE(req: NextRequest) {
  try {
    await connectDB();

    // Validate request body
    const body = await req.json();
    const { id } = body;

    if (!id) {
      return NextResponse.json(
        {
          success: false,
          error: "Link entry ID is required",
        },
        { status: 400 }
      );
    }

    // Check if link entry exists
    const existingLink = await LinkManagement.findById(id);
    if (!existingLink) {
      return NextResponse.json(
        {
          success: false,
          error: "Link entry not found",
        },
        { status: 404 }
      );
    }

    // Delete link entry
    await LinkManagement.findByIdAndDelete(id);

    return NextResponse.json(
      {
        success: true,
        message: "Link entry deleted successfully",
      },
      { status: 200 }
    );
  } catch (err) {
    console.error("Error deleting link entry:", err);

    // Handle cast errors (invalid ObjectId)
    if (err instanceof Error && err.name === "CastError") {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid link entry ID format",
        },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        success: false,
        error: "Internal server error",
      },
      { status: 500 }
    );
  }
}
