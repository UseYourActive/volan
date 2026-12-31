# The topic on which one service tells the others what happened. FIFO: the events of one order stay in order.
variable "service" {
  description = "The service that owns the topic. Only it may send."
  type        = string
}

# The key of AWS is free; one of our own costs money every month.
#trivy:ignore:AWS-0136
resource "aws_sns_topic" "this" {
  name                        = "${var.service}-events.fifo"
  fifo_topic                  = true
  content_based_deduplication = false # the sender gives every event its number
  kms_master_key_id           = "alias/aws/sns"
}

output "arn" {
  value = aws_sns_topic.this.arn
}
