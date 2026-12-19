terraform {
  required_version = ">= 1.10, < 2.0"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "5.100.0"
    }
  }
}
provider "aws" {
  region = var.region
  default_tags {
    tags = { Project = "citadel", Environment = "sandbox" }
  }
}
variable "region" { default = "us-east-1" }
