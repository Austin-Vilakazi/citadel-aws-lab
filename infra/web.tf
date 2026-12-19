variable "dashboard" {
  description = "Leave null to omit all load balancer and compute resources."
  type        = object({ image = string, viewer = string, certificate = string })
  default     = null
  validation {
    condition     = var.dashboard == null ? true : (can(regex("^([0-9]+\\.){3}[0-9]+/32$", var.dashboard.viewer)) && can(cidrhost(var.dashboard.viewer, 0)) && can(regex("@sha256:[0-9a-f]{64}$", var.dashboard.image)) && can(regex("^arn:aws:acm:", var.dashboard.certificate)))
    error_message = "Provide a single IPv4 /32, ACM certificate ARN and immutable container digest."
  }
}
module "web" {
  source    = "./web"
  count     = var.dashboard == null ? 0 : 1
  settings  = var.dashboard
  region    = var.region
  table     = aws_dynamodb_table.history.name
  table_arn = aws_dynamodb_table.history.arn
}
output "dashboard_dns" { value = one(module.web[*].dns) }
