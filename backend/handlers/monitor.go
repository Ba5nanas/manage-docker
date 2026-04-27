package handlers

import (
	"net/http"
	"os/exec"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/shirou/gopsutil/v4/cpu"
	"github.com/shirou/gopsutil/v4/mem"
	"manage-docker/backend/models"
)

type MonitorHandler struct{}

func NewMonitorHandler() *MonitorHandler {
	return &MonitorHandler{}
}

func (h *MonitorHandler) GetStats(c *gin.Context) {
	cpuPercent, err := cpu.Percent(500*time.Millisecond, false)
	if err != nil {
		cpuPercent = []float64{0}
	}

	vmStat, err := mem.VirtualMemory()
	if err != nil {
		vmStat = &mem.VirtualMemoryStat{}
	}

	gpuInfo := getGPUInfo()

	c.JSON(http.StatusOK, models.APIResponse{
		Success: true,
		Data: gin.H{
			"cpu": gin.H{
				"usage":      round(cpuPercent[0]),
				"cores":      getCPUCores(),
				"usagePerCore": getPerCoreCPU(),
			},
			"ram": gin.H{
				"total":       vmStat.Total,
				"used":        vmStat.Used,
				"free":        vmStat.Free,
				"usagePercent": round(vmStat.UsedPercent),
			},
			"gpu": gpuInfo,
		},
	})
}

func getCPUCores() int {
	infos, err := cpu.Info()
	if err != nil {
		return 0
	}
	return len(infos)
}

func getPerCoreCPU() []float64 {
	percents, err := cpu.Percent(500*time.Millisecond, true)
	if err != nil {
		return []float64{}
	}
	rounded := make([]float64, len(percents))
	for i, v := range percents {
		rounded[i] = round(v)
	}
	return rounded
}

func round(v float64) float64 {
	return float64(int(v*100)) / 100
}

func getGPUInfo() gin.H {
	// Try nvidia-smi
	out, err := exec.Command("nvidia-smi", "--query-gpu=name,utilization.gpu,memory.total,memory.used,memory.free,temperature.gpu", "--format=csv,noheader,nounits").Output()
	if err != nil {
		return gin.H{"available": false}
	}

	lines := strings.Split(strings.TrimSpace(string(out)), "\n")
	gpus := []gin.H{}
	for _, line := range lines {
		parts := strings.Split(line, ", ")
		if len(parts) >= 6 {
			util, _ := strconv.ParseFloat(strings.TrimSpace(parts[1]), 64)
			total, _ := strconv.ParseFloat(strings.TrimSpace(parts[2]), 64)
			used, _ := strconv.ParseFloat(strings.TrimSpace(parts[3]), 64)
			free, _ := strconv.ParseFloat(strings.TrimSpace(parts[4]), 64)
			temp, _ := strconv.ParseFloat(strings.TrimSpace(parts[5]), 64)
			gpus = append(gpus, gin.H{
				"name":         strings.TrimSpace(parts[0]),
				"usagePercent": round(util),
				"memoryTotal":  total * 1024 * 1024,
				"memoryUsed":   used * 1024 * 1024,
				"memoryFree":   free * 1024 * 1024,
				"temperature":  round(temp),
			})
		}
	}

	return gin.H{
		"available": true,
		"count":     len(gpus),
		"devices":   gpus,
	}
}
