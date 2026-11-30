import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { getUserFromRequest } from '../../../../lib/auth.js';
import { tripCode } from '../../../../lib/tripCodes.js';

// Supabase storage base URL for car images
const STORAGE_BASE_URL = "/api/sb/storage/v1/object/public/car-images/";

// Helper to get full image URL
const getFullImageUrl = (imageUrl) => {
  if (!imageUrl) return "/images/black.png";
  return imageUrl.startsWith("http") ? imageUrl : `${STORAGE_BASE_URL}${imageUrl}`;
};

export async function GET(request) {
  try {
    // SECURITY: Verify authentication
    const user = getUserFromRequest(request);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Use authenticated user's ID, NOT from query params (prevents IDOR)
    const userId = user.sub;

    // Get the user's token for RLS-compatible queries
    const token = request.cookies?.get?.("auth_token")?.value || 
                  request.headers?.get?.("cookie")?.match(/auth_token=([^;]+)/)?.[1] ||
                  request.headers?.get?.("authorization")?.split?.(" ")?.[1];

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
      {
        global: {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      }
    );

    // Fetch bookings with vehicle details and host details
    const { data: bookings, error } = await supabase
      .from('bookings')
      .select(`
        *,
        vehicles (
          id,
          make,
          model,
          model_year,
          registration_number,
          seating_capacity,
          location_name,
          vehicle_images (image_url, is_primary)
        ),
        hosts (
          id,
          full_name,
          phone,
          email
        )
      `)
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching bookings:', error);
      return NextResponse.json({ error: 'Failed to fetch bookings' }, { status: 500 });
    }

    const now = new Date();

    // Transform data for frontend
    const transformedBookings = bookings.map(booking => {
      // Get the primary vehicle image using same logic as car/[id] page
      const rawImages = booking.vehicles?.vehicle_images || [];
      const sortedImages = [...rawImages].sort((a, b) => (b.is_primary ? 1 : 0) - (a.is_primary ? 1 : 0));
      const primaryImage = sortedImages[0];

      // Use the same helper function as car/[id] page
      const imageUrl = primaryImage ? getFullImageUrl(primaryImage.image_url) : "/images/black.png";

      // Display status (filters and counts): "cancelled" stays; a trip the host has ended (return
      // code) is "completed"; a trip in progress (pickup code entered, not returned) stays
      // "upcoming" even past its end time; otherwise it's by the clock as before.
      // stage: "booked" (show the pickup code) → "onTrip" (show the return code) → "done".
      // trip_started_at / trip_ended_at come from supabase/migrations/20261122_trip_codes.sql; until
      // it's applied they're missing and every trip reads as not started.
      const endTime = new Date(booking.end_time);
      const started = Boolean(booking.trip_started_at);
      const ended = Boolean(booking.trip_ended_at);
      let displayStatus;
      let stage = null;

      if (booking.status === 'cancelled') {
        displayStatus = 'cancelled';
      } else if (ended) {
        displayStatus = 'completed';
        stage = 'done';
      } else if (started) {
        displayStatus = 'upcoming';
        stage = 'onTrip';
      } else if (endTime < now) {
        // End time has passed - booking is completed
        displayStatus = 'completed';
        stage = 'done';
      } else {
        // End time is in the future - booking is upcoming
        displayStatus = 'upcoming';
        stage = 'booked';
      }
      // Only paid bookings get codes, and only the one needed next
      const paid = Boolean(booking.payment_id) || booking.status === 'confirmed';

      return {
        id: booking.id,
        vehicleId: booking.vehicles?.id || null, // dashboard "Book again" opens this car
        title: `${booking.vehicles?.make} ${booking.vehicles?.model}`,
        img: imageUrl,
        rating: 4.5, // Default rating
        features: ['Serviced', `${booking.vehicles?.seating_capacity || 4} Seat`, 'AC'],
        details: [
          `${booking.vehicles?.model_year} model`,
          'good tyre condition',
          'Insurance covered',
          'Luggage space'
        ],
        status: displayStatus,
        originalStatus: booking.status,
        pickup: new Date(booking.start_time).toLocaleDateString('en-IN', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit'
        }),
        dropoff: new Date(booking.end_time).toLocaleDateString('en-IN', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit'
        }),
        price: `₹${booking.total_amount || 0}`,
        amount: Number(booking.total_amount) || 0,
        paymentId: booking.payment_id || null,
        appliedCoupon: booking.applied_coupon || null,
        createdAt: booking.created_at,
        // Additional details for the card
        hostName: booking.hosts?.full_name || 'MM Miles Host',
        hostAddress: booking.vehicles?.location_name || 'Contact host for pickup location',
        carAddress: booking.vehicles?.location_name || null,
        // pickup at the host's address, or home delivery by the host (bookings.handover; older
        // bookings and a missing column read as pickup)
        handover: booking.handover === 'delivery' ? 'delivery' : 'pickup',
        stage,
        startedAt: booking.trip_started_at || null,
        pickupCode: paid && stage === 'booked' ? tripCode(booking.id, 'pickup') : null,
        returnCode: paid && stage === 'onTrip' ? tripCode(booking.id, 'return') : null,
        registrationNumber: booking.vehicles?.registration_number || 'N/A',
        bookingCode: booking.booking_code || `#${booking.id}`,
        hours: booking.hours || 0,
        plan: booking.plan || 'Standard',
        startTime: booking.start_time,
        endTime: booking.end_time,
        seats: booking.vehicles?.seating_capacity || 4,
        modelYear: booking.vehicles?.model_year || 'N/A',
        userName: booking.hosts?.full_name || 'Host Not Found',
        hostPhone: booking.hosts?.phone || '',
      };
    });

    return NextResponse.json(transformedBookings);

  } catch (error) {
    console.error('Dashboard bookings error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}