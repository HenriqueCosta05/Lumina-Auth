# Lumina Auth API Documentation

## Base URL
```
http://localhost:3000/auth
```

## Authentication
All protected endpoints require a Bearer token in the Authorization header:
```
Authorization: Bearer <access_token>
```

## Multi-tenant Header

Tenant-scoped flows should include:

```
x-tenant-id: <tenant-id>
```

Tenant checks are enforced for:

- Email/password login
- Social login
- M2M token issuance
- API key integration auth

## Response Format

### Success Response
```json
{
  "data": {
    // Response payload
  }
}
```

### Error Response
```json
{
  "error": {
    "code": "ERROR_CODE",
    "message": "Human-readable error message",
    "details": {} // Optional additional details
  }
}
```

## Endpoints

### 1. Register User

**Endpoint:** `POST /register`

**Description:** Create a new user account with email and password

**Request Body:**
```json
{
  "email": "user@example.com",
  "password": "SecurePass123!",
  "firstName": "John",
  "lastName": "Doe"
}
```

**Password Requirements:**
- Minimum 8 characters
- At least one uppercase letter (A-Z)
- At least one lowercase letter (a-z)
- At least one number (0-9)
- At least one special character (!@#$%^&*(),.?":{}|<>)

**Response (201 Created):**
```json
{
  "data": {
    "accessToken": "eyJhbGc...",
    "refreshToken": "eyJhbGc...",
    "user": {
      "id": "clk2x8m1j0000...",
      "email": "user@example.com",
      "firstName": "John",
      "lastName": "Doe"
    }
  }
}
```

**Error Responses:**
- `400 Bad Request` - Invalid email format or weak password
- `409 Conflict` - Email already registered

**Example:**
```bash
curl -X POST http://localhost:3000/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "user@example.com",
    "password": "SecurePass123!",
    "firstName": "John"
  }'
```

---

### 2. Login

**Endpoint:** `POST /login`

**Description:** Authenticate user with email and password

**Request Body:**
```json
{
  "email": "user@example.com",
  "password": "SecurePass123!"
}
```

**Response (200 OK):**
```json
{
  "data": {
    "accessToken": "eyJhbGc...",
    "refreshToken": "eyJhbGc...",
    "user": {
      "id": "clk2x8m1j0000...",
      "email": "user@example.com",
      "firstName": "John",
      "lastName": "Doe"
    }
  }
}
```

**Error Responses:**
- `400 Bad Request` - Invalid email format
- `401 Unauthorized` - Invalid credentials or account locked
- `429 Too Many Requests` - Too many failed login attempts

**Security Notes:**
- Account locks for 15 minutes after 5 failed login attempts
- Always use HTTPS in production
- Tokens should not be logged

**Example:**
```bash
curl -X POST http://localhost:3000/auth/login \
  -H "x-tenant-id: tenant-acme" \
  -H "Content-Type: application/json" \
  -d '{
    "email": "user@example.com",
    "password": "SecurePass123!"
  }'
```

---

### 3. Social Login

**Endpoint:** `POST /social/login`

**Description:** Login/register using a social provider token

**Request Body:**
```json
{
  "provider": "GOOGLE",
  "idToken": "<provider-id-token>",
  "mfaCode": "123456"
}
```

**Response (200 OK):**
```json
{
  "data": {
    "accessToken": "eyJhbGc...",
    "refreshToken": "eyJhbGc...",
    "user": {
      "id": "clk2x8m1j0000...",
      "email": "user@example.com",
      "firstName": "Jane",
      "lastName": "Doe"
    }
  }
}
```

**Error Responses:**
- `400 Bad Request` - Validation error
- `401 Unauthorized` - Invalid credentials / MFA required
- `403 Forbidden` - Tenant policy disables social login or cross-tenant access

---

### 3. Refresh Token

**Endpoint:** `POST /refresh`

**Description:** Get a new access token using a refresh token

**Request Body:**
```json
{
  "refreshToken": "eyJhbGc..."
}
```

**Response (200 OK):**
```json
{
  "data": {
    "accessToken": "eyJhbGc...",
    "refreshToken": "eyJhbGc..."
  }
}
```

**Error Responses:**
- `400 Bad Request` - Refresh token is required
- `401 Unauthorized` - Invalid, expired, or revoked refresh token

**Token Details:**
- Access Token: Valid for 15 minutes
- Refresh Token: Valid for 7 days
- Refresh tokens are rotated on use (old token is revoked)

**Example:**
```bash
curl -X POST http://localhost:3000/auth/refresh \
  -H "Content-Type: application/json" \
  -d '{
    "refreshToken": "eyJhbGc..."
  }'
```

---

### 4. Logout

**Endpoint:** `POST /logout`

**Description:** Logout user and revoke refresh token

**Request Body:**
```json
{
  "refreshToken": "eyJhbGc..."
}
```

**Response (200 OK):**
```json
{
  "data": {
    "message": "Logged out successfully"
  }
}
```

**Error Responses:**
- `400 Bad Request` - Refresh token is required
- `401 Unauthorized` - Invalid token

**Example:**
```bash
curl -X POST http://localhost:3000/auth/logout \
  -H "Content-Type: application/json" \
  -d '{
    "refreshToken": "eyJhbGc..."
  }'
```

---

### 5. Get Current User Profile

**Endpoint:** `GET /me`

**Description:** Get the current authenticated user's profile

**Headers:**
```
Authorization: Bearer <access_token>
```

**Response (200 OK):**
```json
{
  "data": {
    "id": "clk2x8m1j0000...",
    "email": "user@example.com",
    "firstName": "John",
    "lastName": "Doe",
    "isActive": true
  }
}
```

**Error Responses:**
- `401 Unauthorized` - Missing or invalid Bearer token

**Example:**
```bash
curl -X GET http://localhost:3000/auth/me \
  -H "Authorization: Bearer eyJhbGc..."
```

---

## Health Check

**Endpoint:** `GET /health`

**Description:** Check API health status

**Response (200 OK):**
```json
{
  "status": "ok",
  "timestamp": "2024-04-25T10:30:00.000Z"
}
```

**Example:**
```bash
curl http://localhost:3000/health
```

---

## Error Codes

| Code | Status | Description |
|------|--------|-------------|
| `VALIDATION_ERROR` | 400 | Invalid input data |
| `UNAUTHORIZED` | 401 | Missing or invalid authentication |
| `FORBIDDEN` | 403 | Insufficient permissions |
| `NOT_FOUND` | 404 | Resource not found |
| `CONFLICT` | 409 | Resource already exists |
| `TOO_MANY_REQUESTS` | 429 | Rate limit exceeded |
| `INTERNAL_SERVER_ERROR` | 500 | Server error |

---

## Rate Limiting

The API implements rate limiting to prevent abuse:

- **General endpoints:** 100 requests per 15 minutes per IP
- **Authentication endpoints:** 5 requests per 15 minutes per IP

When rate limited, the response will be:
```
HTTP/1.1 429 Too Many Requests
Retry-After: <seconds>
```

---

## Token Structure

### Access Token (JWT)
```json
{
  "userId": "clk2x8m1j0000...",
  "email": "user@example.com",
  "iat": 1682423400,
  "exp": 1682424300
}
```

- **Valid for:** 15 minutes (configurable)
- **Used for:** Authenticating API requests
- **Rotation:** Optional refresh via refresh endpoint

### Refresh Token (JWT)
```json
{
  "userId": "clk2x8m1j0000...",
  "tokenId": "clk2x8m2j0000...",
  "iat": 1682423400,
  "exp": 1690199400
}
```

- **Valid for:** 7 days (configurable)
- **Used for:** Obtaining new access tokens
- **Rotation:** Automatic rotation on use (old token revoked)

---

## Security Best Practices

1. **HTTPS Only** - Always use HTTPS in production
2. **Token Storage** - Store refresh tokens securely (httpOnly cookies preferred)
3. **Token Rotation** - Refresh tokens are automatically rotated
4. **Logout** - Always call logout endpoint when needed
5. **Rate Limiting** - Respect rate limit headers
6. **Error Handling** - Don't expose internal error details to clients

---

## Common Scenarios

### Authentication Flow
1. User registers → Receives access + refresh tokens
2. User makes API requests with access token
3. When access token expires → Use refresh token
4. Refresh endpoint → Get new access + refresh tokens
5. User logs out → Refresh token revoked

### Handling Expired Tokens
```javascript
try {
  // API request with expired token
  const response = await fetch('/api/endpoint', {
    headers: { Authorization: `Bearer ${accessToken}` }
  });
  
  if (response.status === 401) {
    // Try refreshing the token
    const refreshResponse = await fetch('/auth/refresh', {
      method: 'POST',
      body: JSON.stringify({ refreshToken })
    });
    
    if (refreshResponse.ok) {
      const { data } = await refreshResponse.json();
      // Retry original request with new token
    } else {
      // Redirect to login
    }
  }
} catch (error) {
  // Handle error
}
```

---

## Support

For issues or questions, please refer to:
- [Development Guide](./DEVELOPMENT.md)
- [README](./README.md)
- GitHub Issues
