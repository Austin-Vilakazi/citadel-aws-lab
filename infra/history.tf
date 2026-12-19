resource "aws_dynamodb_table" "history" {
  name         = "citadel-history"
  billing_mode = "PAY_PER_REQUEST"
  hash_key     = "scope"
  range_key    = "scan"
  attribute {
    name = "scope"
    type = "S"
  }
  attribute {
    name = "scan"
    type = "S"
  }
  ttl {
    attribute_name = "expires"
    enabled        = true
  }
  point_in_time_recovery { enabled = true }
}
resource "aws_cloudwatch_metric_alarm" "errors" {
  alarm_name          = "citadel-scan-errors"
  namespace           = "AWS/Lambda"
  metric_name         = "Errors"
  dimensions          = { FunctionName = aws_lambda_function.guard.function_name }
  comparison_operator = "GreaterThanThreshold"
  threshold           = 0
  evaluation_periods  = 1
  statistic           = "Sum"
  period              = 300
  treat_missing_data  = "notBreaching"
}
resource "aws_cloudwatch_log_metric_filter" "drift" {
  name           = "citadel-drift"
  log_group_name = aws_cloudwatch_log_group.guard.name
  pattern        = "\"DRIFT\""
  metric_transformation {
    name      = "Drift"
    namespace = "Citadel"
    value     = "1"
  }
}
resource "aws_cloudwatch_metric_alarm" "drift" {
  alarm_name          = "citadel-storage-drift"
  namespace           = "Citadel"
  metric_name         = "Drift"
  comparison_operator = "GreaterThanThreshold"
  threshold           = 0
  evaluation_periods  = 1
  statistic           = "Sum"
  period              = 3600
  treat_missing_data  = "notBreaching"
}
