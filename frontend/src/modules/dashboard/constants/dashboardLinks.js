import {
  Building2, CalendarCheck, CalendarClock, Heart, House, LayoutDashboard,
  MessageSquare, Search, UserRound, UsersRound,
} from 'lucide-react';

const messagesLink = { path: 'messages', label: 'Messages', icon: MessageSquare };
export const profileLink = { path: 'profile', label: 'My Profile', icon: UserRound };

export const dashboardLinks = {
  student: [
    { path: '', label: 'Home', icon: House },
    { path: 'search-pgs', label: 'Explore PGs', icon: Search },
    { path: 'my-bookings', label: 'My Bookings', icon: CalendarCheck },
    { path: 'wishlist', label: 'Wishlist', icon: Heart },
    messagesLink,
  ],
  pg_owner: [
    { path: '', label: 'Dashboard', icon: LayoutDashboard },
    { path: 'properties', label: 'My Properties', icon: Building2 },
    { path: 'booking-requests', label: 'Booking Requests', icon: CalendarClock },
    { path: 'student-records', label: 'Student Records', icon: UsersRound },
    messagesLink,
  ],
};
