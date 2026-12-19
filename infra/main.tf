variable "repair" {
  type    = bool
  default = false
}
resource "aws_s3_bucket" "assets" {
  bucket_prefix = "citadel-assets-"
  force_destroy = false
}
resource "aws_s3_bucket_public_access_block" "assets" {
  bucket                  = aws_s3_bucket.assets.id
  block_public_acls       = true
  ignore_public_acls      = true
  block_public_policy     = true
  restrict_public_buckets = true
}
resource "aws_cloudwatch_log_group" "guard" {
  name              = "/aws/lambda/citadel-guard"
  retention_in_days = 7
}
resource "aws_iam_role" "guard" {
  name_prefix = "citadel-guard-"
  assume_role_policy = jsonencode({
    Version   = "2012-10-17"
    Statement = [{ Effect = "Allow", Action = "sts:AssumeRole", Principal = { Service = "lambda.amazonaws.com" } }]
  })
}
locals {
  actions = var.repair ? ["s3:GetBucketPublicAccessBlock", "s3:PutBucketPublicAccessBlock"] : ["s3:GetBucketPublicAccessBlock"]
}
resource "aws_iam_role_policy" "guard" {
  role = aws_iam_role.guard.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      { Effect = "Allow", Action = local.actions, Resource = aws_s3_bucket.assets.arn },
      { Effect = "Allow", Action = "dynamodb:PutItem", Resource = aws_dynamodb_table.history.arn },
      { Effect = "Allow", Action = ["logs:CreateLogStream", "logs:PutLogEvents"], Resource = "${aws_cloudwatch_log_group.guard.arn}:*" }
    ]
  })
}
resource "aws_lambda_function" "guard" {
  function_name    = "citadel-guard"
  filename         = "${path.module}/guard.zip"
  source_code_hash = filebase64sha256("${path.module}/guard.zip")
  role             = aws_iam_role.guard.arn
  handler          = "guard.handler"
  runtime          = "python3.13"
  timeout          = 15
  environment {
    variables = { HISTORY = aws_dynamodb_table.history.name, TARGET = aws_s3_bucket.assets.id, REPAIR = tostring(var.repair) }
  }
  depends_on = [aws_iam_role_policy.guard, aws_cloudwatch_log_group.guard, aws_s3_bucket_public_access_block.assets]
}
resource "aws_cloudwatch_event_rule" "scan" {
  name                = "citadel-hourly"
  schedule_expression = "rate(1 hour)"
}
resource "aws_lambda_permission" "scan" {
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.guard.function_name
  principal     = "events.amazonaws.com"
  source_arn    = aws_cloudwatch_event_rule.scan.arn
}
resource "aws_cloudwatch_event_target" "scan" {
  rule       = aws_cloudwatch_event_rule.scan.name
  arn        = aws_lambda_function.guard.arn
  depends_on = [aws_lambda_permission.scan]
}
