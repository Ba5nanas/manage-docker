package models

type User struct {
	ID        int    `json:"id"`
	Username  string `json:"username"`
	Password  string `json:"-"`
	Role      string `json:"role"`
	PortStart int    `json:"portStart"`
	PortEnd   int    `json:"portEnd"`
}

type LoginRequest struct {
	Username string `json:"username" binding:"required"`
	Password string `json:"password" binding:"required"`
}

type RegisterRequest struct {
	Username string `json:"username" binding:"required,min=3,max=50"`
	Password string `json:"password" binding:"required,min=6"`
}

type CreateUserRequest struct {
	Username  string `json:"username" binding:"required,min=3,max=50"`
	Password  string `json:"password" binding:"required,min=6"`
	PortStart int    `json:"portStart"`
	PortEnd   int    `json:"portEnd"`
}

type UpdateUserRequest struct {
	PortStart int    `json:"portStart"`
	PortEnd   int    `json:"portEnd"`
	Password  string `json:"password,omitempty"`
	Role      string `json:"role,omitempty"`
}

type AuthResponse struct {
	Success bool   `json:"success"`
	Message string `json:"message"`
	Token   string `json:"token,omitempty"`
	User    *User  `json:"user,omitempty"`
}
