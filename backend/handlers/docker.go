package handlers

import (
	"bytes"
	"context"
	"encoding/binary"
	"fmt"
	"io"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/docker/docker/api/types/container"
	"github.com/docker/docker/api/types/filters"
	"github.com/docker/docker/api/types/image"
	"github.com/docker/docker/api/types/network"
	"github.com/docker/docker/api/types/volume"
	"github.com/docker/docker/client"
	"github.com/docker/go-connections/nat"
	"github.com/gin-gonic/gin"
	"manage-docker/backend/middleware"
	"manage-docker/backend/models"
)

const ownerLabel = "manage-docker.owner"

type DockerHandler struct {
	cli *client.Client
}

func NewDockerHandler() (*DockerHandler, error) {
	cli, err := client.NewClientWithOpts(client.FromEnv, client.WithAPIVersionNegotiation())
	if err != nil {
		return nil, err
	}
	return &DockerHandler{cli: cli}, nil
}

func (h *DockerHandler) Close() {
	if h.cli != nil {
		h.cli.Close()
	}
}

// demuxDockerStream reads Docker multiplexed stream and separates stdout/stderr
func demuxDockerStream(reader io.Reader) ([]byte, []byte, error) {
	header := make([]byte, 8)
	var stdout, stderr bytes.Buffer

	for {
		_, err := io.ReadFull(reader, header)
		if err == io.EOF {
			break
		}
		if err != nil {
			return nil, nil, err
		}

		streamType := header[0]
		size := binary.BigEndian.Uint32(header[4:8])

		payload := make([]byte, size)
		_, err = io.ReadFull(reader, payload)
		if err != nil {
			return nil, nil, err
		}

		switch streamType {
		case 1:
			stdout.Write(payload)
		case 2:
			stderr.Write(payload)
		}
	}

	return stdout.Bytes(), stderr.Bytes(), nil
}

func getContainerOwner(labels map[string]string) string {
	if labels == nil {
		return ""
	}
	return labels[ownerLabel]
}

func canManageContainer(c *gin.Context, containerOwner string) bool {
	currentUser, err := middleware.GetCurrentUser(c)
	if err != nil || currentUser == nil {
		return false
	}
	if currentUser.Role == "superadmin" {
		return true
	}
	return containerOwner == currentUser.Username
}

func validateUserPorts(c *gin.Context, ports map[string]string) error {
	currentUser, err := middleware.GetCurrentUser(c)
	if err != nil || currentUser == nil {
		return fmt.Errorf("unable to identify current user")
	}
	if currentUser.Role == "superadmin" {
		return nil
	}
	if currentUser.PortStart == 0 && currentUser.PortEnd == 0 {
		return fmt.Errorf("no port range assigned to your account")
	}
	for hostPort := range ports {
		portNum, err := strconv.Atoi(hostPort)
		if err != nil {
			return fmt.Errorf("invalid port: %s", hostPort)
		}
		if portNum < currentUser.PortStart || portNum > currentUser.PortEnd {
			return fmt.Errorf("port %d is outside your allowed range (%d-%d)", portNum, currentUser.PortStart, currentUser.PortEnd)
		}
	}
	return nil
}

func (h *DockerHandler) ListContainers(c *gin.Context) {
	ctx := context.Background()

	listOptions := container.ListOptions{
		All: true,
	}

	if c.Query("all") == "false" {
		listOptions.All = false
	}
	if status := c.Query("status"); status != "" {
		listOptions.Filters = filters.NewArgs()
		listOptions.Filters.Add("status", status)
	}

	containers, err := h.cli.ContainerList(ctx, listOptions)
	if err != nil {
		c.JSON(http.StatusInternalServerError, models.APIResponse{Success: false, Message: err.Error()})
		return
	}

	result := make([]models.Container, 0, len(containers))
	for _, ct := range containers {
		ports := make([]models.Port, 0, len(ct.Ports))
		for _, p := range ct.Ports {
			ports = append(ports, models.Port{
				IP:          p.IP,
				PrivatePort: p.PrivatePort,
				PublicPort:  p.PublicPort,
				Type:        p.Type,
			})
		}

		owner := getContainerOwner(ct.Labels)

		result = append(result, models.Container{
			ID:        ct.ID,
			Names:     ct.Names,
			Image:     ct.Image,
			Status:    ct.Status,
			State:     ct.State,
			Ports:     ports,
			Labels:    ct.Labels,
			Created:   ct.Created,
			CreatedAt: time.Unix(ct.Created/1000, 0),
			Owner:     owner,
		})
	}

	c.JSON(http.StatusOK, models.APIResponse{Success: true, Data: result})
}

func (h *DockerHandler) ListImages(c *gin.Context) {
	ctx := context.Background()

	images, err := h.cli.ImageList(ctx, image.ListOptions{})
	if err != nil {
		c.JSON(http.StatusInternalServerError, models.APIResponse{Success: false, Message: err.Error()})
		return
	}

	result := make([]models.Image, 0, len(images))
	for _, img := range images {
		result = append(result, models.Image{
			ID:          img.ID,
			RepoTags:    img.RepoTags,
			RepoDigests: img.RepoDigests,
			Size:        img.Size,
			Created:     img.Created,
			Labels:      img.Labels,
		})
	}

	c.JSON(http.StatusOK, models.APIResponse{Success: true, Data: result})
}

func (h *DockerHandler) RemoveImage(c *gin.Context) {
	ctx := context.Background()
	id := strings.TrimSpace(c.Param("id"))
	if id == "" {
		c.JSON(http.StatusBadRequest, models.APIResponse{Success: false, Message: "image id is required"})
		return
	}

	currentUser, _ := middleware.GetCurrentUser(c)
	if currentUser == nil || currentUser.Role != "superadmin" {
		c.JSON(http.StatusForbidden, models.APIResponse{Success: false, Message: "only superadmin can remove images"})
		return
	}

	_, err := h.cli.ImageRemove(ctx, id, image.RemoveOptions{Force: true})
	if err != nil {
		c.JSON(http.StatusInternalServerError, models.APIResponse{Success: false, Message: err.Error()})
		return
	}

	c.JSON(http.StatusOK, models.APIResponse{Success: true, Message: fmt.Sprintf("image %s removed", id)})
}

func (h *DockerHandler) StartContainer(c *gin.Context) {
	ctx := context.Background()
	id := strings.TrimSpace(c.Param("id"))
	if id == "" {
		c.JSON(http.StatusBadRequest, models.APIResponse{Success: false, Message: "container id is required"})
		return
	}

	inspect, err := h.cli.ContainerInspect(ctx, id)
	if err != nil {
		c.JSON(http.StatusInternalServerError, models.APIResponse{Success: false, Message: err.Error()})
		return
	}

	owner := getContainerOwner(inspect.Config.Labels)
	if !canManageContainer(c, owner) {
		c.JSON(http.StatusForbidden, models.APIResponse{Success: false, Message: "you can only manage your own containers"})
		return
	}

	if err := h.cli.ContainerStart(ctx, id, container.StartOptions{}); err != nil {
		c.JSON(http.StatusInternalServerError, models.APIResponse{Success: false, Message: err.Error()})
		return
	}

	c.JSON(http.StatusOK, models.APIResponse{Success: true, Message: fmt.Sprintf("container %s started", id)})
}

func (h *DockerHandler) StopContainer(c *gin.Context) {
	ctx := context.Background()
	id := strings.TrimSpace(c.Param("id"))
	if id == "" {
		c.JSON(http.StatusBadRequest, models.APIResponse{Success: false, Message: "container id is required"})
		return
	}

	inspect, err := h.cli.ContainerInspect(ctx, id)
	if err != nil {
		c.JSON(http.StatusInternalServerError, models.APIResponse{Success: false, Message: err.Error()})
		return
	}

	owner := getContainerOwner(inspect.Config.Labels)
	if !canManageContainer(c, owner) {
		c.JSON(http.StatusForbidden, models.APIResponse{Success: false, Message: "you can only manage your own containers"})
		return
	}

	if err := h.cli.ContainerStop(ctx, id, container.StopOptions{}); err != nil {
		c.JSON(http.StatusInternalServerError, models.APIResponse{Success: false, Message: err.Error()})
		return
	}

	c.JSON(http.StatusOK, models.APIResponse{Success: true, Message: fmt.Sprintf("container %s stopped", id)})
}

func (h *DockerHandler) RestartContainer(c *gin.Context) {
	ctx := context.Background()
	id := strings.TrimSpace(c.Param("id"))
	if id == "" {
		c.JSON(http.StatusBadRequest, models.APIResponse{Success: false, Message: "container id is required"})
		return
	}

	inspect, err := h.cli.ContainerInspect(ctx, id)
	if err != nil {
		c.JSON(http.StatusInternalServerError, models.APIResponse{Success: false, Message: err.Error()})
		return
	}

	owner := getContainerOwner(inspect.Config.Labels)
	if !canManageContainer(c, owner) {
		c.JSON(http.StatusForbidden, models.APIResponse{Success: false, Message: "you can only manage your own containers"})
		return
	}

	if err := h.cli.ContainerRestart(ctx, id, container.StopOptions{}); err != nil {
		c.JSON(http.StatusInternalServerError, models.APIResponse{Success: false, Message: err.Error()})
		return
	}

	c.JSON(http.StatusOK, models.APIResponse{Success: true, Message: fmt.Sprintf("container %s restarted", id)})
}

func (h *DockerHandler) ContainerLogs(c *gin.Context) {
	ctx := context.Background()
	id := strings.TrimSpace(c.Param("id"))
	if id == "" {
		c.JSON(http.StatusBadRequest, models.APIResponse{Success: false, Message: "container id is required"})
		return
	}

	inspect, err := h.cli.ContainerInspect(ctx, id)
	if err != nil {
		c.JSON(http.StatusInternalServerError, models.APIResponse{Success: false, Message: err.Error()})
		return
	}

	owner := getContainerOwner(inspect.Config.Labels)
	if !canManageContainer(c, owner) {
		c.JSON(http.StatusForbidden, models.APIResponse{Success: false, Message: "you can only view logs of your own containers"})
		return
	}

	tail := c.DefaultQuery("tail", "100")
	since := c.Query("since")
	until := c.Query("until")

	options := container.LogsOptions{
		ShowStdout: true,
		ShowStderr: true,
		Tail:       tail,
		Timestamps: true,
	}
	if since != "" {
		options.Since = since
	}
	if until != "" {
		options.Until = until
	}

	reader, err := h.cli.ContainerLogs(ctx, id, options)
	if err != nil {
		c.JSON(http.StatusInternalServerError, models.APIResponse{Success: false, Message: err.Error()})
		return
	}
	defer reader.Close()

	stdout, stderr, err := demuxDockerStream(reader)
	if err != nil {
		c.JSON(http.StatusInternalServerError, models.APIResponse{Success: false, Message: err.Error()})
		return
	}

	c.JSON(http.StatusOK, models.APIResponse{
		Success: true,
		Data: gin.H{
			"stdout": string(stdout),
			"stderr": string(stderr),
		},
	})
}

func (h *DockerHandler) ContainerExec(c *gin.Context) {
	ctx := context.Background()
	id := strings.TrimSpace(c.Param("id"))
	if id == "" {
		c.JSON(http.StatusBadRequest, models.APIResponse{Success: false, Message: "container id is required"})
		return
	}

	inspect, err := h.cli.ContainerInspect(ctx, id)
	if err != nil {
		c.JSON(http.StatusInternalServerError, models.APIResponse{Success: false, Message: err.Error()})
		return
	}

	owner := getContainerOwner(inspect.Config.Labels)
	if !canManageContainer(c, owner) {
		c.JSON(http.StatusForbidden, models.APIResponse{Success: false, Message: "you can only exec into your own containers"})
		return
	}

	var req struct {
		Command string `json:"command" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, models.APIResponse{Success: false, Message: err.Error()})
		return
	}

	execConfig := container.ExecOptions{
		AttachStdout: true,
		AttachStderr: true,
		Cmd:          []string{"sh", "-c", req.Command},
	}

	execResp, err := h.cli.ContainerExecCreate(ctx, id, execConfig)
	if err != nil {
		c.JSON(http.StatusInternalServerError, models.APIResponse{Success: false, Message: err.Error()})
		return
	}

	attachResp, err := h.cli.ContainerExecAttach(ctx, execResp.ID, container.ExecAttachOptions{})
	if err != nil {
		c.JSON(http.StatusInternalServerError, models.APIResponse{Success: false, Message: err.Error()})
		return
	}
	defer attachResp.Close()

	stdout, stderr, err := demuxDockerStream(attachResp.Reader)
	if err != nil {
		c.JSON(http.StatusInternalServerError, models.APIResponse{Success: false, Message: err.Error()})
		return
	}

	c.JSON(http.StatusOK, models.APIResponse{
		Success: true,
		Data: gin.H{
			"stdout": string(stdout),
			"stderr": string(stderr),
		},
	})
}

func (h *DockerHandler) RemoveContainer(c *gin.Context) {
	ctx := context.Background()
	id := strings.TrimSpace(c.Param("id"))
	if id == "" {
		c.JSON(http.StatusBadRequest, models.APIResponse{Success: false, Message: "container id is required"})
		return
	}

	inspect, err := h.cli.ContainerInspect(ctx, id)
	if err != nil {
		c.JSON(http.StatusInternalServerError, models.APIResponse{Success: false, Message: err.Error()})
		return
	}

	owner := getContainerOwner(inspect.Config.Labels)
	if !canManageContainer(c, owner) {
		c.JSON(http.StatusForbidden, models.APIResponse{Success: false, Message: "you can only manage your own containers"})
		return
	}

	force := c.Query("force") == "true"

	if err := h.cli.ContainerRemove(ctx, id, container.RemoveOptions{Force: force}); err != nil {
		c.JSON(http.StatusInternalServerError, models.APIResponse{Success: false, Message: err.Error()})
		return
	}

	c.JSON(http.StatusOK, models.APIResponse{Success: true, Message: fmt.Sprintf("container %s removed", id)})
}

func (h *DockerHandler) PruneContainers(c *gin.Context) {
	ctx := context.Background()
	report, err := h.cli.ContainersPrune(ctx, filters.Args{})
	if err != nil {
		c.JSON(http.StatusInternalServerError, models.APIResponse{Success: false, Message: err.Error()})
		return
	}

	c.JSON(http.StatusOK, models.APIResponse{
		Success: true,
		Message: fmt.Sprintf("pruned %d containers, reclaimed %d bytes", len(report.ContainersDeleted), report.SpaceReclaimed),
		Data:    report,
	})
}

func (h *DockerHandler) SystemInfo(c *gin.Context) {
	ctx := context.Background()
	info, err := h.cli.Info(ctx)
	if err != nil {
		c.JSON(http.StatusInternalServerError, models.APIResponse{Success: false, Message: err.Error()})
		return
	}

	c.JSON(http.StatusOK, models.APIResponse{Success: true, Data: info})
}

func (h *DockerHandler) SystemPrune(c *gin.Context) {
	ctx := context.Background()

	containersReport, _ := h.cli.ContainersPrune(ctx, filters.Args{})
	imagesReport, _ := h.cli.ImagesPrune(ctx, filters.Args{})
	networksReport, _ := h.cli.NetworksPrune(ctx, filters.Args{})
	volumesReport, _ := h.cli.VolumesPrune(ctx, filters.Args{})

	totalSpace := containersReport.SpaceReclaimed + imagesReport.SpaceReclaimed + volumesReport.SpaceReclaimed

	c.JSON(http.StatusOK, models.APIResponse{
		Success: true,
		Message: fmt.Sprintf("pruned %d containers, %d images, %d networks, %d volumes, reclaimed %d bytes",
			len(containersReport.ContainersDeleted),
			len(imagesReport.ImagesDeleted),
			len(networksReport.NetworksDeleted),
			len(volumesReport.VolumesDeleted),
			totalSpace),
		Data: gin.H{
			"containers": containersReport,
			"images":     imagesReport,
			"networks":   networksReport,
			"volumes":    volumesReport,
		},
	})
}

func (h *DockerHandler) PullImage(c *gin.Context) {
	ctx := context.Background()
	var req struct {
		Image string `json:"image" binding:"required"`
		Tag   string `json:"tag"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, models.APIResponse{Success: false, Message: err.Error()})
		return
	}

	tag := req.Tag
	if tag == "" {
		tag = "latest"
	}
	ref := req.Image + ":" + tag

	reader, err := h.cli.ImagePull(ctx, ref, image.PullOptions{})
	if err != nil {
		c.JSON(http.StatusInternalServerError, models.APIResponse{Success: false, Message: err.Error()})
		return
	}
	defer reader.Close()
	io.Copy(io.Discard, reader)

	c.JSON(http.StatusOK, models.APIResponse{Success: true, Message: "image pulled: " + ref})
}

func (h *DockerHandler) RunContainer(c *gin.Context) {
	ctx := context.Background()
	var req struct {
		Image         string            `json:"image" binding:"required"`
		Name          string            `json:"name"`
		Tag           string            `json:"tag"`
		Ports         map[string]string `json:"ports"`
		Env           []string          `json:"env"`
		Privileged    bool              `json:"privileged"`
		CapAdd        []string          `json:"capAdd"`
		CapDrop       []string          `json:"capDrop"`
		SecurityOpt   []string          `json:"securityOpt"`
		User          string            `json:"user"`
		RestartPolicy string            `json:"restartPolicy"`
		Volumes       map[string]string `json:"volumes"`
		Networks      []string          `json:"networks"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, models.APIResponse{Success: false, Message: err.Error()})
		return
	}

	// Validate ports against user's allowed range
	if len(req.Ports) > 0 {
		if err := validateUserPorts(c, req.Ports); err != nil {
			c.JSON(http.StatusForbidden, models.APIResponse{Success: false, Message: err.Error()})
			return
		}
	}

	tag := req.Tag
	if tag == "" {
		tag = "latest"
	}
	ref := req.Image + ":" + tag

	_, _, err := h.cli.ImageInspectWithRaw(ctx, ref)
	if err != nil {
		reader, err := h.cli.ImagePull(ctx, ref, image.PullOptions{})
		if err != nil {
			c.JSON(http.StatusInternalServerError, models.APIResponse{Success: false, Message: "failed to pull image: " + err.Error()})
			return
		}
		io.Copy(io.Discard, reader)
		reader.Close()
	}

	currentUser, _ := middleware.GetCurrentUser(c)
	labels := map[string]string{}
	if currentUser != nil {
		labels[ownerLabel] = currentUser.Username
	}

	config := &container.Config{
		Image:  ref,
		Env:    req.Env,
		Labels: labels,
	}
	if req.User != "" {
		config.User = req.User
	}

	hostConfig := &container.HostConfig{
		Privileged:  req.Privileged,
		CapAdd:      req.CapAdd,
		CapDrop:     req.CapDrop,
		SecurityOpt: req.SecurityOpt,
	}

	if req.RestartPolicy != "" {
		hostConfig.RestartPolicy = container.RestartPolicy{Name: container.RestartPolicyMode(req.RestartPolicy)}
	}

	if len(req.Ports) > 0 {
		portBindings := nat.PortMap{}
		exposedPorts := nat.PortSet{}
		for hostPort, containerPort := range req.Ports {
			port, err := nat.NewPort("tcp", containerPort)
			if err != nil {
				continue
			}
			exposedPorts[port] = struct{}{}
			portBindings[port] = []nat.PortBinding{
				{HostIP: "0.0.0.0", HostPort: hostPort},
			}
		}
		config.ExposedPorts = exposedPorts
		hostConfig.PortBindings = portBindings
	}

	if len(req.Volumes) > 0 {
		binds := []string{}
		for hostPath, containerPath := range req.Volumes {
			binds = append(binds, hostPath+":"+containerPath)
		}
		hostConfig.Binds = binds
	}

	var netConfig *network.NetworkingConfig
	if len(req.Networks) > 0 {
		netConfig = &network.NetworkingConfig{
			EndpointsConfig: map[string]*network.EndpointSettings{},
		}
		for _, netName := range req.Networks {
			netConfig.EndpointsConfig[netName] = &network.EndpointSettings{}
		}
	}

	resp, err := h.cli.ContainerCreate(ctx, config, hostConfig, netConfig, nil, req.Name)
	if err != nil {
		c.JSON(http.StatusInternalServerError, models.APIResponse{Success: false, Message: err.Error()})
		return
	}

	if err := h.cli.ContainerStart(ctx, resp.ID, container.StartOptions{}); err != nil {
		c.JSON(http.StatusInternalServerError, models.APIResponse{Success: false, Message: err.Error()})
		return
	}

	c.JSON(http.StatusOK, models.APIResponse{Success: true, Message: "container started: " + resp.ID, Data: gin.H{"id": resp.ID}})
}

func (h *DockerHandler) CreateVolume(c *gin.Context) {
	ctx := context.Background()
	var req struct {
		Name   string            `json:"name" binding:"required"`
		Driver string            `json:"driver"`
		Labels map[string]string `json:"labels"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, models.APIResponse{Success: false, Message: err.Error()})
		return
	}

	driver := req.Driver
	if driver == "" {
		driver = "local"
	}

	currentUser, _ := middleware.GetCurrentUser(c)
	labels := req.Labels
	if labels == nil {
		labels = map[string]string{}
	}
	if currentUser != nil {
		labels[ownerLabel] = currentUser.Username
	}

	vol, err := h.cli.VolumeCreate(ctx, volume.CreateOptions{
		Name:   req.Name,
		Driver: driver,
		Labels: labels,
	})
	if err != nil {
		c.JSON(http.StatusInternalServerError, models.APIResponse{Success: false, Message: err.Error()})
		return
	}
	c.JSON(http.StatusOK, models.APIResponse{Success: true, Message: fmt.Sprintf("volume %s created", req.Name), Data: vol})
}

func (h *DockerHandler) ListVolumes(c *gin.Context) {
	ctx := context.Background()
	vols, err := h.cli.VolumeList(ctx, volume.ListOptions{})
	if err != nil {
		c.JSON(http.StatusInternalServerError, models.APIResponse{Success: false, Message: err.Error()})
		return
	}
	c.JSON(http.StatusOK, models.APIResponse{Success: true, Data: vols.Volumes})
}

func (h *DockerHandler) RemoveVolume(c *gin.Context) {
	ctx := context.Background()
	name := strings.TrimSpace(c.Param("name"))
	if name == "" {
		c.JSON(http.StatusBadRequest, models.APIResponse{Success: false, Message: "volume name is required"})
		return
	}

	// Inspect to check ownership
	vol, err := h.cli.VolumeInspect(ctx, name)
	if err != nil {
		c.JSON(http.StatusInternalServerError, models.APIResponse{Success: false, Message: err.Error()})
		return
	}
	owner := ""
	if vol.Labels != nil {
		owner = vol.Labels[ownerLabel]
	}
	if !canManageContainer(c, owner) {
		c.JSON(http.StatusForbidden, models.APIResponse{Success: false, Message: "you can only remove your own volumes"})
		return
	}

	if err := h.cli.VolumeRemove(ctx, name, true); err != nil {
		c.JSON(http.StatusInternalServerError, models.APIResponse{Success: false, Message: err.Error()})
		return
	}
	c.JSON(http.StatusOK, models.APIResponse{Success: true, Message: fmt.Sprintf("volume %s removed", name)})
}

func (h *DockerHandler) CreateNetwork(c *gin.Context) {
	ctx := context.Background()
	var req struct {
		Name   string            `json:"name" binding:"required"`
		Driver string            `json:"driver"`
		Labels map[string]string `json:"labels"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, models.APIResponse{Success: false, Message: err.Error()})
		return
	}

	driver := req.Driver
	if driver == "" {
		driver = "bridge"
	}

	currentUser, _ := middleware.GetCurrentUser(c)
	labels := req.Labels
	if labels == nil {
		labels = map[string]string{}
	}
	if currentUser != nil {
		labels[ownerLabel] = currentUser.Username
	}

	resp, err := h.cli.NetworkCreate(ctx, req.Name, network.CreateOptions{
		Driver: driver,
		Labels: labels,
	})
	if err != nil {
		c.JSON(http.StatusInternalServerError, models.APIResponse{Success: false, Message: err.Error()})
		return
	}
	c.JSON(http.StatusOK, models.APIResponse{Success: true, Message: fmt.Sprintf("network %s created", req.Name), Data: gin.H{"id": resp.ID}})
}

func (h *DockerHandler) ListNetworks(c *gin.Context) {
	ctx := context.Background()
	nets, err := h.cli.NetworkList(ctx, network.ListOptions{})
	if err != nil {
		c.JSON(http.StatusInternalServerError, models.APIResponse{Success: false, Message: err.Error()})
		return
	}
	c.JSON(http.StatusOK, models.APIResponse{Success: true, Data: nets})
}

func (h *DockerHandler) RemoveNetwork(c *gin.Context) {
	ctx := context.Background()
	id := strings.TrimSpace(c.Param("id"))
	if id == "" {
		c.JSON(http.StatusBadRequest, models.APIResponse{Success: false, Message: "network id is required"})
		return
	}

	// Inspect to check ownership
	nets, err := h.cli.NetworkInspect(ctx, id, network.InspectOptions{})
	if err != nil {
		c.JSON(http.StatusInternalServerError, models.APIResponse{Success: false, Message: err.Error()})
		return
	}
	owner := ""
	if nets.Labels != nil {
		owner = nets.Labels[ownerLabel]
	}
	if !canManageContainer(c, owner) {
		c.JSON(http.StatusForbidden, models.APIResponse{Success: false, Message: "you can only remove your own networks"})
		return
	}

	if err := h.cli.NetworkRemove(ctx, id); err != nil {
		c.JSON(http.StatusInternalServerError, models.APIResponse{Success: false, Message: err.Error()})
		return
	}
	c.JSON(http.StatusOK, models.APIResponse{Success: true, Message: fmt.Sprintf("network %s removed", id)})
}
