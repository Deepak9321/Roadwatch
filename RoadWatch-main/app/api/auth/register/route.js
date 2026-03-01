import connectDB from '@/lib/mongodb';
import User from '@/models/User';
import { checkRateLimit } from '@/lib/rateLimit';

export async function POST(req) {
  try {
    // Rate limit registrations per IP
    const ip = req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || 'unknown';
    const rateLimit = checkRateLimit(`register:${ip}`, { maxRequests: 5, windowMs: 3600000 }); // 5 registrations per hour
    if (rateLimit.isLimited) {
      return Response.json(
        { success: false, message: 'Too many registration attempts. Please try again later.' },
        { status: 429 }
      );
    }

    await connectDB();

    const bodyText = await req.text();
    let payload = {};
    try {
      payload = bodyText ? JSON.parse(bodyText) : {};
    } catch (err) {
      return Response.json(
        { success: false, message: 'Invalid request format' },
        { status: 400 }
      );
    }

    const { email, name, password, confirmPassword } = payload;

    // Validation
    if (!email || !name || !password || !confirmPassword) {
      return Response.json(
        { success: false, message: 'All fields are required (email, name, password, confirmPassword)' },
        { status: 400 }
      );
    }

    // Email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return Response.json(
        { success: false, message: 'Please provide a valid email address' },
        { status: 400 }
      );
    }

    // Name validation
    const trimmedName = name.trim();
    if (trimmedName.length < 2 || trimmedName.length > 100) {
      return Response.json(
        { success: false, message: 'Name must be between 2 and 100 characters' },
        { status: 400 }
      );
    }

    // Password validation
    if (password.length < 8) {
      return Response.json(
        { success: false, message: 'Password must be at least 8 characters long' },
        { status: 400 }
      );
    }

    // Check password strength
    const hasUpperCase = /[A-Z]/.test(password);
    const hasLowerCase = /[a-z]/.test(password);
    const hasNumbers = /\d/.test(password);

    if (!(hasUpperCase && hasLowerCase && hasNumbers)) {
      return Response.json(
        { success: false, message: 'Password must contain uppercase, lowercase, and numbers' },
        { status: 400 }
      );
    }

    if (password !== confirmPassword) {
      return Response.json(
        { success: false, message: 'Passwords do not match' },
        { status: 400 }
      );
    }

    // Check if user already exists (case-insensitive)
    const normalizedEmail = email.toLowerCase();
    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return Response.json(
        { success: false, message: 'An account with this email already exists' },
        { status: 400 }
      );
    }

    // Create new user
    const user = await User.create({
      email: normalizedEmail,
      name: trimmedName,
      password,
    });

    return Response.json(
      {
        success: true,
        message: 'Registration successful. Please log in with your credentials.',
        user: {
          id: user._id,
          email: user.email,
          name: user.name,
          role: user.role,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Registration error:', error);
    return Response.json(
      { success: false, message: 'Registration failed. Please try again.' },
      { status: 500 }
    );
  }
}
