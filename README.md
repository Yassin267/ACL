# CampusConnect3

## Motivation
CampusConnect3 was created to streamline campus activities, event management, and community engagement for students, staff, and vendors. The motivation behind this project is to provide a unified platform where users can discover, register for, and manage campus events, access facilities, and interact with various campus services efficiently. The project aims to enhance campus life by making information and participation more accessible and organized.

## Build Status & Known Issues

**Build Status:** Stable, but under active development. All core features are functional.

**Known Issues:**
- Forecasting reports may be inaccurate if event data is sparse or inconsistent.
- The website does not update automatically when something changes (e.g., new notifications); users must reload to see updates.
- Vendor document uploads can fail for files larger than 10MB.
- Email notifications are sometimes marked as spam by some providers.


## Code Style
- **Frontend:** Follows React and JavaScript ES6+ conventions. Component and file names use PascalCase (e.g., `EventCard.jsx`). Variables and functions use camelCase (e.g., `handleSubmit`).
- **Backend:** Node.js/Express code uses camelCase for variables/functions and PascalCase for classes. Folder structure is modular by feature.
- **Linting:** ESLint and Prettier are used for code formatting and consistency.

## Tech/Framework Used
- **Frontend:** React, Vite, Tailwind CSS
- **Backend:** Node.js, Express.js
- **Database:** MongoDB (Mongoose ODM)
- **Authentication:** JWT, OAuth (where applicable)
- **Payments:** Stripe API
- **Mailing Service:** Nodemailer (SMTP for transactional emails)
- **Other:** Context API, RESTful APIs, and various utility libraries

## Features

- User registration and authentication (Students, Staff, TA, Professors, Vendors)
- Email verification for new users and role-based verification for staff/TA/professors
- Admin management of user roles, account creation, and deletion
- Vendor registration, document upload (tax card, logo, IDs), and company validation
- Vendor participation in bazaars/booths, including application, payment, and QR code generation
- Vendor GUC loyalty program participation and management
- Event creation and management (workshops, trips, bazaars, booths, conferences, gym sessions)
- Event editing, archiving, and deletion (with restrictions)
- Event search, filter, and sort by name, type, location, date
- Event registration, payment (Stripe/wallet), and cancellation with refund
- Event favorites, ratings, and comments
- Viewing and managing registered, upcoming, and past events
- Certificate of attendance generation and email delivery
- Admin/event office reporting: attendance, sales, filtering, and sorting
- Notification system for new events, reminders, status changes, and vendor requests
- Poll creation and voting for vendor booth selection
- Court booking and gym session registration
- Real-time and email notifications for key actions (registration, payment, cancellations, edits)


## Screenshots
Below are screenshots of the CampusConnect3 system. (Replace image paths with actual screenshots from your project)

![Home Page](client/src/assets/screenshots/home.png)
![Event List](client/src/assets/screenshots/events.png)
![Event Registration](client/src/assets/screenshots/registration.png)
![Admin Dashboard](client/src/assets/screenshots/admin.png)
![Vendor Upload](client/src/assets/screenshots/vendor_upload.png)


## Code Examples
Here are some example functions from the project:

```js
// Example: User Authentication (client/src/api/auth.js)
export async function loginUser(credentials) {
	return http.post('/auth/login', credentials);
}
```

```js
// Example: Event Registration (client/src/api/registrations.js)
export async function registerForEvent(eventId, userId) {
	return http.post(`/registrations/${eventId}`, { userId });
}
```

```js
// Example: Payment Processing (client/src/api/payments.js)
export async function processPayment(paymentData) {
	return http.post('/payments/charge', paymentData);
}
```

```js
// Example: Role Guard Component (client/src/components/RoleGuard.jsx)
export default function RoleGuard({ role, children }) {
	const { user } = useAuth();
	if (user?.role !== role) return null;
	return children;
}
```

```js
// Example: Format Date Utility (client/src/utils/format.js)
export function formatDate(date) {
	return new Date(date).toLocaleDateString();
}
```

## Installation
To run CampusConnect3 locally, follow these steps:

1. **Clone the repository:**
	```sh
	git clone https://github.com/Advanced-Computer-Lab-2025/CampusConnect3.git
	```
2. **Install dependencies for both client and server:**
	```sh
	cd CampusConnect3/client
	npm install
	cd ../server
	npm install
	```
3. **Set up environment variables:**
	- Create `.env` in both client and server folders and fill in required values (API keys, DB URI, etc.)
4. **Start the development servers:**
	  ```sh
	  npm run dev
	  ```
5. **Access the app:**
	- Frontend: http://localhost:5173
	- Backend API: http://localhost:5002

## API References
Here are some example API routes:

| Method | Endpoint                | Description                       |
|--------|-------------------------|-----------------------------------|
| POST   | /auth/login             | User login                        |
| GET    | /events                 | Get all events                    |
| POST   | /registrations/:eventId | Register for an event             |
| POST   | /payments/charge        | Process a payment                 |
| GET    | /me                     | Get current user profile          |

## Tests
Testing is performed using Postman and Jest. Below are examples of test cases (replace with your actual screenshots):

![Login Test](client/src/assets/tests/login_test.png)
![Event Fetch Test](client/src/assets/tests/event_fetch_test.png)
![Registration Test](client/src/assets/tests/registration_test.png)
![Payment Test](client/src/assets/tests/payment_test.png)
![Delete Event Test](client/src/assets/tests/delete_event_test.png)

## Contribute
Contributions are welcome! Please open an issue or submit a pull request. See the issues tab for known problems. All contributions should follow the existing code style and include relevant tests. The project is not perfect—your help is appreciated!

## Credits
- Thanks to all open-source contributors and the creators of libraries used in this project.
- Special thanks to YouTube tutorials and documentation from the React, Node.js, and MongoDB communities.
- Any code or inspiration taken from online sources is credited in code comments or documentation.

## License
This project is licensed under the Apache 2.0 License. See LICENSE file for details.

**Third-party licenses used in this project:**
- React: MIT License
- Vite: MIT License
- Tailwind CSS: MIT License
- Node.js: MIT License
- Express.js: MIT License
- Mongoose: MIT License
- Stripe: See Stripe's own terms and policies
```
