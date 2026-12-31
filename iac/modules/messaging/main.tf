# Who tells whom. It is the same in every environment, so what works on your computer works there too.
locals {
  # Services that tell others what happened. Each gets the topic <service>-events.fifo.
  tellers = toset(["garage"])

  # Queues, by name. "hears" lists the services whose events come in, with the types this queue wants; [] means all.
  # "reader" is the only service that may read the queue.
  queues = merge({
    # Filled by the partner for parcels, not by a service of ours.
    "garage-shipments" = { reader = "garage", hears = {} }
  }, var.more_queues)
}

variable "more_queues" {
  description = "Queues that only one environment has, for example one where tests see our events."
  type = map(object({
    reader = string
    hears  = map(list(string))
  }))
  default = {}
}

variable "seconds_for_the_work" {
  description = "See modules/queue. Short on your computer, so that a test does not wait."
  type        = number
  default     = 60
}

module "topic" {
  source   = "../topic"
  for_each = local.tellers
  service  = each.value
}

module "queue" {
  source               = "../queue"
  for_each             = local.queues
  name                 = each.key
  seconds_for_the_work = var.seconds_for_the_work
  topics               = { for teller, types in each.value.hears : teller => { arn = module.topic[teller].arn, types = types } }
}

output "topics" {
  description = "By service: the value of EVENTS_TOPIC_ARN."
  value       = { for service, topic in module.topic : service => topic.arn }
}

output "queues" {
  description = "By name: address, and the ARN that rights are given for."
  value = { for name, queue in module.queue : name => {
    url      = queue.url
    arn      = queue.arn
    dead_arn = queue.dead_arn
    reader   = local.queues[name].reader
  } }
}
