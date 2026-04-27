package models

import "time"

type Container struct {
	ID      string            `json:"id"`
	Names   []string          `json:"names"`
	Image   string            `json:"image"`
	Status  string            `json:"status"`
	State   string            `json:"state"`
	Ports   []Port            `json:"ports"`
	Labels  map[string]string `json:"labels"`
	Created int64             `json:"created"`
	CreatedAt time.Time       `json:"createdAt"`
	Owner   string            `json:"owner"`
}

type Port struct {
	IP          string `json:"ip,omitempty"`
	PrivatePort uint16 `json:"privatePort"`
	PublicPort  uint16 `json:"publicPort,omitempty"`
	Type        string `json:"type"`
}

type Image struct {
	ID          string            `json:"id"`
	RepoTags    []string          `json:"repoTags"`
	RepoDigests []string          `json:"repoDigests"`
	Size        int64             `json:"size"`
	Created     int64             `json:"created"`
	Labels      map[string]string `json:"labels,omitempty"`
}

type ContainerActionRequest struct {
	ID string `json:"id" uri:"id" binding:"required"`
}

type APIResponse struct {
	Success bool   `json:"success"`
	Message string `json:"message"`
	Data    any    `json:"data,omitempty"`
}
